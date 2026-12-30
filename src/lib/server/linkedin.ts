import { and, asc, count, eq, inArray, isNotNull, ne, sql } from 'drizzle-orm';
import { bacaLinkedin, urlLinkedin } from '../shared/linkedin.ts';
import { namaSah } from '../shared/names.ts';
import { audit } from './audit.ts';
import { db, t } from './db/index.ts';
import type { User } from './db/schema.ts';
import { notify } from './notify.ts';
import { adaLinkedin, denied } from './users.ts';

type Salah = { ok: false; message: string };
/** Periksa username sebelum disimpan. Pemiliknya dicek manual oleh admin, karena LinkedIn tidak menyediakan cara resmi membaca nama dari username. */
export async function periksaLinkedin(u: User, nama: string, isi: string): Promise<{ ok: true; linkedin: string } | Salah> {
	const v = bacaLinkedin(isi);
	if (!v) return { ok: false, message: 'Isi username LinkedIn yang benar, contoh: budi-santoso.' };
	if (u.linkedinCek === 'ditolak' && v === u.linkedin && nama === u.linkedinNama) return { ok: false, message: 'Data ini sama dengan yang ditolak. Perbaiki nama atau username-nya dulu.' };
	if (await denied({ sub: `linkedin:${v}` })) return { ok: false, message: 'Username ini tidak bisa dipakai.' };
	const [dipakai] = await db.select({ id: t.users.id }).from(t.users).where(and(eq(t.users.linkedin, v), ne(t.users.id, u.id), ne(t.users.linkedinCek, 'ditolak'))).limit(1);
	return dipakai ? { ok: false, message: 'Username ini sudah dipakai akun lain. Kalau ini milikmu, hubungi admin.' } : { ok: true, linkedin: v };
}
export const menunggu = and(eq(t.users.linkedinCek, 'tunggu'), isNotNull(t.users.onboardedAt), ne(t.users.status, 'closed'));
export const jumlahMenunggu = async () => (await db.select({ n: count() }).from(t.users).where(menunggu))[0].n;
/** Masukkan ke antrean admin. Admin dikabari sekali, saat antrean yang tadinya kosong mulai terisi. */
export async function antreLinkedin(u: User, linkedin: string, nama: string) {
	const kosong = (await jumlahMenunggu()) === 0;
	await db.update(t.users).set({ linkedin, linkedinCek: 'tunggu', linkedinNama: nama, linkedinAlasan: null, linkedinAt: new Date(), fullName: nama }).where(eq(t.users.id, u.id));
	if (!kosong) return;
	const mods = await db.select({ id: t.users.id }).from(t.users).where(and(inArray(t.users.role, ['owner', 'moderator']), ne(t.users.id, u.id)));
	await notify(mods.map((m) => m.id), 'admin-linkedin', { url: '/admin/linkedin', vars: {} });
}
export async function kirimLinkedin(u: User, isi: string, namaBaru?: string): Promise<{ ok: true; linkedin: string; message: string } | Salah> {
	// Nama hanya bisa ikut diperbaiki di sini bila sebelumnya ditolak. Selain itu lewat profil, yang ada batasnya.
	const nama = u.linkedinCek === 'ditolak' && namaBaru !== undefined ? namaSah(namaBaru) : u.fullName;
	if (!nama) return { ok: false, message: 'Isi nama lengkapmu.' };
	const r = await periksaLinkedin(u, nama, isi);
	if (!r.ok) return r;
	if (r.linkedin === u.linkedin && u.linkedinCek !== 'ditolak') return { ok: true, linkedin: r.linkedin, message: 'Tidak ada yang berubah.' };
	// Ikut terkunci bersama nama. Kalau username masih bisa diganti, statusnya kembali menunggu dan nama terbuka lagi.
	if (u.linkedinCek === 'disetujui') return { ok: false, message: 'LinkedIn-mu sudah dicek dan terkunci. Hubungi admin kalau perlu diganti.' };
	try { await antreLinkedin(u, r.linkedin, nama); }
	catch (e) { if (((e as { cause?: { code?: string } }).cause ?? (e as { code?: string })).code === '23505') return { ok: false, message: 'Username ini baru saja dipakai akun lain.' }; throw e; }
	await audit(u.id, u.linkedinCek === 'ditolak' ? 'linkedin.kirim-ulang' : 'linkedin.kirim', u.id);
	return { ok: true, linkedin: r.linkedin, message: 'Terkirim. Kamu tetap bisa pakai aplikasi selama kami mengeceknya.' };
}

export const daftarLinkedin = (s: 'tunggu' | 'disetujui' | 'ditolak') => db.select({
	u: t.users, google: sql<string | null>`(select name from identities i where i.user_id = users.id and i.provider = 'google')`
}).from(t.users).where(s === 'tunggu' ? menunggu : eq(t.users.linkedinCek, s)).orderBy(s === 'tunggu' ? asc(t.users.linkedinAt) : sql`${t.users.linkedinAt} desc`).limit(100);
/** Putuskan sekali. Nama dan username yang dilihat admin harus masih sama, supaya tidak menyetujui data yang baru saja diganti. */
export async function putuskanLinkedin(admin: string, id: string, lihat: { linkedin: string; nama: string }, alasan: string | null): Promise<boolean> {
	const [u] = await db.update(t.users).set(alasan ? { linkedinCek: 'ditolak', linkedinAlasan: alasan, linkedinTolak: sql`${t.users.linkedinTolak} + 1` } : { linkedinCek: 'disetujui', linkedinAlasan: null, linkedinTolak: 0 })
		.where(and(eq(t.users.id, id), eq(t.users.linkedin, lihat.linkedin), eq(t.users.fullName, lihat.nama), alasan ? inArray(t.users.linkedinCek, ['tunggu', 'disetujui']) : eq(t.users.linkedinCek, 'tunggu'))).returning();
	if (!u) return false;
	await audit(admin, alasan ? 'linkedin.tolak' : 'linkedin.setujui', id, alasan ? { alasan } : {});
	await notify([id], alasan ? 'linkedin-tolak' : 'linkedin-ok', { url: '/akun', vars: alasan ? { alasan } : {} });
	return true;
}

/** Tautan profil hanya untuk teman seajakan, dan untuk host yang sedang menimbang permintaan gabung. Nama lengkap orang tidak terbuka ke semua pengguna. */
export async function linkedinTerlihat(lihat: string, ids: string[]): Promise<Record<string, string>> {
	if (!ids.length) return {};
	const r = await db.select().from(t.users).where(and(inArray(t.users.id, ids), sql`(users.id = ${lihat} or exists (select 1 from participants x join participants y using (invitation_id) join invitations i on i.id = x.invitation_id
		where x.user_id = ${lihat} and y.user_id = users.id and x.status = 'joined' and i.status in ('open', 'completed') and (y.status = 'joined' or (x.is_host and y.status = 'pending'))))`));
	return Object.fromEntries(r.filter(adaLinkedin).map((x) => [x.id, urlLinkedin(x.linkedin!)]));
}
