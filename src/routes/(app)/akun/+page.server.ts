import { fail, redirect } from '@sveltejs/kit';
import { and, count, desc, eq, gt, isNull, ne } from 'drizzle-orm';
import { endAllSessions, endSession } from '#lib/server/auth.ts';
import { audit } from '#lib/server/audit.ts';
import { myAreas } from '#lib/server/area.ts';
import { bereskanAkun } from '#lib/server/hapus.ts';
import { getConfig } from '#lib/server/config.ts';
import { db, t } from '#lib/server/db/index.ts';
import { punyaSandi } from '#lib/server/local.ts';
import { antreLinkedin } from '#lib/server/linkedin.ts';
import { namaSah } from '#lib/shared/names.ts';
import { providerReady } from '#lib/server/oidc.ts';
import { vapidPublic } from '#lib/server/push.ts';
import { allow } from '#lib/server/ratelimit.ts';
import { deleteFile, ImageError, saveImage } from '#lib/server/storage.ts';
import { identitiesOf, publicUsers } from '#lib/server/users.ts';
import { periksaPesan } from '#lib/shared/filter.ts';
import { cekBio, rapikanBio } from '#lib/shared/rules.ts';
import type { Actions, PageServerLoad } from './$types';
/** Berapa kali nama diganti sendiri dalam 30 hari. */
const gantiNama = async (id: string) => (await db.select({ n: count() }).from(t.auditLog).where(and(eq(t.auditLog.actorId, id), eq(t.auditLog.action, 'akun.nama-diganti'), gt(t.auditLog.createdAt, new Date(Date.now() - 30 * 864e5)))))[0].n;
export const load: PageServerLoad = async ({ locals, url }) => {
	const u = locals.user!, c = await getConfig(), ids = await identitiesOf(u.id);
	const blok = await db.select({ id: t.blocks.blockedId }).from(t.blocks).where(eq(t.blocks.blockerId, u.id));
	const sanksi = await db.select().from(t.sanctions).where(and(eq(t.sanctions.userId, u.id), ne(t.sanctions.kind, 'restore'), gt(t.sanctions.createdAt, new Date(Date.now() - 180 * 864e5)))).orderBy(desc(t.sanctions.id)).limit(5);
	return {
		akun: { nama: u.fullName, email: u.email, nomor: u.phone, bio: u.bio, kota: u.city, push: u.pushOn, surel: u.emailOn, mental: !!u.emailMental }, ids: ids.map((i) => ({ p: i.provider, nama: i.name })), google: await providerReady('google'), li: { username: u.linkedin ?? '', cek: u.linkedinCek, alasan: u.linkedinAlasan }, sisaNama: Math.max(0, c.account.nameChangesPerMonth - (await gantiNama(u.id))),
		perluGender: !u.gender, sandi: await punyaSandi(u.id), kabari: c.notify.areaAlerts, area: (await myAreas(u.id)).length, vapid: await vapidPublic(), kanal: { push: c.notify.push, email: c.notify.email }, kontak: c.site.contactEmail, blokir: [...(await publicUsers(blok.map((b) => b.id))).values()].map((p) => ({ id: p.id, nama: p.nama })),
		sanksi: sanksi.map((s) => ({ id: s.id, kind: s.kind, reason: s.reason, at: s.createdAt })), galat: url.searchParams.get('galat'), tertaut: url.searchParams.has('tertaut')
	};
};
export const actions: Actions = {
	// Hanya untuk akun lama yang belum memilih. Setelah itu, hanya admin yang bisa mengubahnya.
	gender: async ({ locals, request }) => {
		const g = String((await request.formData()).get('gender'));
		if (g !== 'cewek' && g !== 'cowok') return fail(400, { profil: 'Pilih cewek atau cowok.' });
		await db.update(t.users).set({ gender: g }).where(and(eq(t.users.id, locals.user!.id), isNull(t.users.gender)));
		return { ok: 'Tersimpan.' };
	},
	profil: async ({ locals, request }) => {
		const u = locals.user!, f = await request.formData(), bio = rapikanBio(String(f.get('bio') ?? '')), city = String(f.get('kota') ?? '').trim().slice(0, 60);
		// Pengguna lama yang belum pernah mengisi tetap bisa menyimpan yang lain, tetapi yang sudah ada tidak bisa dikosongkan.
		const salahBio = bio || u.bio ? cekBio(bio) : null;
		if (salahBio) return fail(400, { profil: salahBio });
		if (periksaPesan(city).length) return fail(400, { profil: 'Jangan tulis nomor HP, tautan, akun medsos, atau penawaran di area.' });
		const nama = f.has('nama') ? namaSah(String(f.get('nama'))) : u.fullName;
		if (!nama) return fail(400, { profil: 'Isi nama lengkap tanpa angka atau simbol.' });
		if (nama !== u.fullName && u.linkedinCek === 'disetujui') return fail(400, { profil: 'Namamu sudah dicek bersama LinkedIn, jadi tidak bisa diganti. Hubungi admin kalau ada yang salah.' });
		if (nama !== u.fullName && (await gantiNama(u.id)) >= (await getConfig()).account.nameChangesPerMonth) return fail(400, { profil: 'Jatah ganti nama bulan ini sudah habis. Hubungi admin kalau perlu.' });
		const foto = f.get('foto');
		let avatarKey = u.avatarKey;
		if (foto instanceof File && foto.size) {
			if (!allow(`avatar:${u.id}`, 10, 3600)) return fail(429, { profil: 'Terlalu sering mengganti foto.' });
			try { avatarKey = await saveImage('avatar', Buffer.from(await foto.arrayBuffer()), u.id); } catch (e) { if (e instanceof ImageError) return fail(400, { profil: e.message }); throw e; }
		} else if (f.get('hapus') === '1') avatarKey = null;
		await db.update(t.users).set({ bio, city, avatarKey }).where(eq(t.users.id, u.id));
		if (u.avatarKey && u.avatarKey !== avatarKey) await deleteFile(u.avatarKey).catch(() => {});
		if (nama !== u.fullName) {
			await audit(u.id, 'akun.nama-diganti', u.id, { dari: u.fullName, ke: nama });
			// Masih menunggu dicek: antreannya memakai nama yang baru.
			if (u.linkedin && u.linkedinCek !== 'ditolak') { await antreLinkedin(u, u.linkedin, nama); return { ok: 'Profil tersimpan. LinkedIn-mu akan dicek dengan nama baru.' }; }
			await db.update(t.users).set({ fullName: nama }).where(eq(t.users.id, u.id));
		}
		return { ok: 'Profil tersimpan.' };
	},
	notif: async ({ locals, request }) => {
		const f = await request.formData();
		await db.update(t.users).set({ pushOn: f.get('push') === 'on', emailOn: f.get('email') === 'on' }).where(eq(t.users.id, locals.user!.id));
		return { ok: 'Pengaturan notifikasi tersimpan.' };
	},
	bukaBlokir: async ({ locals, request }) => { await db.delete(t.blocks).where(and(eq(t.blocks.blockerId, locals.user!.id), eq(t.blocks.blockedId, String((await request.formData()).get('id'))))); return { ok: 'Blokir dibuka.' }; },
	keluarSemua: async ({ locals, cookies }) => { await endAllSessions(locals.user!.id); await endSession(cookies); redirect(303, '/masuk'); },
	hapus: async ({ locals, request, cookies }) => {
		const u = locals.user!;
		if (String((await request.formData()).get('yakin') ?? '').trim().toUpperCase() !== 'HAPUS') return fail(400, { hapus: 'Ketik HAPUS untuk melanjutkan.' });
		if (u.role === 'owner') return fail(400, { hapus: 'Akun pemilik tidak bisa dihapus. Pindahkan perannya dulu dari Admin.' });
		await bereskanAkun(u, 'Host menghapus akunnya.');
		await endSession(cookies);
		// Akun yang sedang ditangguhkan tidak bisa dihapus untuk menghindari peninjauan: datanya ditahan sampai laporan selesai.
		if (u.status === 'suspended') { await db.update(t.users).set({ status: 'closed', bio: '', avatarKey: null }).where(eq(t.users.id, u.id)); await endAllSessions(u.id); await audit(u.id, 'akun.hapus-ditunda', u.id); }
		else { await db.delete(t.users).where(eq(t.users.id, u.id)); await audit(null, 'akun.hapus-sendiri', u.id); }
		redirect(303, '/masuk');
	}
};
