import { fail, redirect } from '@sveltejs/kit';
import { eq, sql } from 'drizzle-orm';
import { endSession } from '#lib/server/auth.ts';
import { getConfig } from '#lib/server/config.ts';
import { db, t } from '#lib/server/db/index.ts';
import { consentAll } from '#lib/server/legal.ts';
import { aman } from '#lib/server/next.ts';
import { antreLinkedin, periksaLinkedin } from '#lib/server/linkedin.ts';
import { namaSah } from '#lib/shared/names.ts';
import { providerReady } from '#lib/server/oidc.ts';
import { allow } from '#lib/server/ratelimit.ts';
import { saveImage } from '#lib/server/storage.ts';
import { passTurnstile, turnstileKey } from '#lib/server/turnstile.ts';
import { denied, deny, identitiesOf } from '#lib/server/users.ts';
import { periksaPesan } from '#lib/shared/filter.ts';
import { BIO_DITOLAK, normalNomor, rapikanBio } from '#lib/shared/rules.ts';
import { umur, wibDate } from '#lib/shared/time.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const u = locals.user!;
	const next = aman(url.searchParams.get('next'));
	if (u.onboardedAt) redirect(303, next);
	const ids = await identitiesOf(u.id), c = await getConfig();
	return {
		next, nama: u.fullName, email: u.email, sitekey: await turnstileKey(), minAge: c.account.minAge, site: c.site.name, maks: wibDate(new Date()),
		akun: ids.map((i) => ({ p: i.provider, nama: i.name, foto: !!i.picture })), google: await providerReady('google'),
		wajibLinkedin: c.account.requireLinkedin, galat: url.searchParams.get('galat')
	};
};
const FOTO = ['googleusercontent.com', 'licdn.com'];
async function fotoAkun(url: string, userId: string) {
	const h = new URL(url);
	if (h.protocol !== 'https:' || !FOTO.some((d) => h.hostname.endsWith('.' + d))) return null;
	const r = await fetch(h, { signal: AbortSignal.timeout(8000), redirect: 'error' });
	return r.ok ? saveImage('avatar', Buffer.from(await r.arrayBuffer()), userId) : null;
}
export const actions: Actions = {
	default: async ({ locals, request, cookies, url, getClientAddress }) => {
		const u = locals.user;
		if (!u) redirect(303, '/masuk');
		if (u.onboardedAt) redirect(303, '/');
		const f = await request.formData(), s = (k: string) => String(f.get(k) ?? '').trim();
		const v = { nama: s('nama').replace(/\s+/g, ' '), email: s('email').toLowerCase(), lahir: s('lahir'), nomor: s('nomor'), gender: s('gender'), bio: rapikanBio(s('bio')), linkedin: s('linkedin').slice(0, 300) };
		if (!allow(`daftar:${getClientAddress()}`, 20, 600)) return fail(429, { v, errors: {} as Record<string, string>, message: 'Terlalu sering mencoba. Tunggu beberapa menit.' });
		const c = await getConfig(), errors: Record<string, string> = {};
		if (!namaSah(v.nama)) errors.nama = 'Isi nama lengkapmu.';
		const email = u.email ?? v.email;
		if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = 'Isi email yang benar.';
		else if (!u.email && (await db.select({ id: t.users.id }).from(t.users).where(sql`lower(${t.users.email}) = ${email}`)).length) errors.email = 'Email ini sudah dipakai akun lain.';
		const nomor = normalNomor(v.nomor);
		if (!nomor) errors.nomor = 'Isi nomor HP yang benar, contoh 0812 3456 7890.';
		if (!['cewek', 'cowok'].includes(v.gender)) errors.gender = 'Pilih cewek atau cowok.';
		if (periksaPesan(v.bio).length) errors.bio = BIO_DITOLAK;
		const usia = umur(v.lahir);
		if (!/^\d{4}-\d{2}-\d{2}$/.test(v.lahir) || Number.isNaN(Date.parse(v.lahir)) || usia < 0 || usia > 110) errors.lahir = 'Isi tanggal lahirmu.';
		let li: string | null = null;
		if (v.linkedin || c.account.requireLinkedin) { const r = await periksaLinkedin(u, v.nama, v.linkedin); if (r.ok) li = r.linkedin; else errors.linkedin = r.message; }
		if (f.get('setuju') !== 'on') errors.setuju = 'Centang dulu untuk melanjutkan.';
		if (!Object.keys(errors).length && !(await passTurnstile(f, getClientAddress()))) errors.robot = 'Pemeriksaan anti-robot belum lolos. Coba lagi.';
		if (Object.keys(errors).length) return fail(400, { v, errors, message: '' });
		const ids = await identitiesOf(u.id), subs = ids.map((i) => `${i.provider}:${i.subject}`);
		if (usia < c.account.minAge) {
			// Tolak sampai cukup umur, supaya tidak bisa langsung mencoba tanggal lain. Data pendaftarannya dihapus.
			const [y, m, d] = v.lahir.split('-').map(Number);
			await deny({ email: u.email, phone: nomor }, subs, 'usia', new Date(Date.UTC(y + c.account.minAge, m - 1, d)));
			await endSession(cookies);
			await db.delete(t.users).where(eq(t.users.id, u.id));
			redirect(303, '/masuk?galat=usia');
		}
		if (await denied({ phone: nomor, email })) return fail(400, { v, errors: { nomor: 'Data ini tidak bisa dipakai mendaftar.' } as Record<string, string>, message: '' });
		let avatarKey: string | null = null;
		const pic = ids.find((i) => i.picture)?.picture;
		if (f.get('foto') === 'on' && pic) try { avatarKey = await fotoAkun(pic, u.id); } catch (e) { console.error('Foto akun gagal diambil:', (e as Error).message); }
		await db.update(t.users).set({ fullName: v.nama, email, birthDate: v.lahir, phone: nomor, gender: v.gender as 'cewek' | 'cowok', bio: v.bio, avatarKey, onboardedAt: new Date() }).where(eq(t.users.id, u.id));
		await consentAll(u.id);
		// Kalau username-nya baru saja direbut orang lain, pendaftaran tetap jadi dan kolomnya diminta lagi di aplikasi.
		if (li) await antreLinkedin(u, li, v.nama).catch((e) => console.error('LinkedIn belum tersimpan:', (e as Error).message));
		redirect(303, aman(url.searchParams.get('next')) === '/' ? '/?baru=1' : aman(url.searchParams.get('next')));
	}
};
