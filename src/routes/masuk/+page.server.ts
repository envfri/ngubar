import { fail, redirect } from '@sveltejs/kit';
import { getConfig } from '#lib/server/config.ts';
import { providerReady } from '#lib/server/oidc.ts';
import { aman } from '#lib/server/next.ts';
import { createSession } from '#lib/server/auth.ts';
import { adaLokal, masukLokal } from '#lib/server/local.ts';
import { allow } from '#lib/server/ratelimit.ts';
import type { Actions, PageServerLoad } from './$types';
const PESAN: Record<string, string> = {
	batal: 'Kamu membatalkan proses masuk.', gagal: 'Masuk belum berhasil. Coba lagi sebentar lagi.', ditolak: 'Akun ini tidak bisa dipakai di sini.',
	tutup: 'Pendaftaran sedang ditutup sementara.', usia: 'Belum bisa ikut dulu, ya. Ini khusus yang sudah cukup umur.',
	'sudah-ada': 'Email ini sudah terhubung ke akun lain dari penyedia yang sama.', dipakai: 'Akun itu sudah dipakai pengguna lain.'
};
export const load: PageServerLoad = async ({ locals, url }) => {
	const next = aman(url.searchParams.get('next'));
	if (locals.user) redirect(303, next);
	const [c, google, linkedin] = await Promise.all([getConfig(), providerReady('google'), providerReady('linkedin')]);
	return { lokal: c.account.localLogin && (await adaLokal()), next, google, linkedin, site: c.site.name, minAge: c.account.minAge, donasi: c.donation.enabled, pesan: PESAN[url.searchParams.get('galat') ?? ''] ?? null };
};
export const actions: Actions = {
	lokal: async ({ request, cookies, url, locals, getClientAddress }) => {
		const next = aman(url.searchParams.get('next'));
		if (locals.user) redirect(303, next);
		const f = await request.formData(), email = String(f.get('email') ?? '').trim().toLowerCase().slice(0, 200), sandi = String(f.get('sandi') ?? '').slice(0, 200);
		if (!allow(`lokal:${getClientAddress()}`, 20, 900) || !allow(`lokal-email:${email}`, 8, 900)) return fail(429, { email, salah: 'Terlalu sering mencoba. Tunggu 15 menit.' });
		const u = await masukLokal(email, sandi);
		if (!u) return fail(400, { email, salah: 'Email atau kata sandi salah.' });
		await createSession(u.id, cookies, request.headers.get('user-agent'));
		redirect(303, u.onboardedAt ? next : `/daftar?next=${encodeURIComponent(next)}`);
	}
};
