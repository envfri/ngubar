import { redirect } from '@sveltejs/kit';
import { getConfig } from '#lib/server/config.ts';
import { providerReady } from '#lib/server/oidc.ts';
import { aman } from '#lib/server/next.ts';
import type { PageServerLoad } from './$types';
const PESAN: Record<string, string> = {
	batal: 'Kamu membatalkan proses masuk.', gagal: 'Masuk belum berhasil. Coba lagi sebentar lagi.', ditolak: 'Akun ini tidak bisa dipakai di sini.',
	tutup: 'Pendaftaran sedang ditutup sementara.', usia: 'Belum bisa ikut dulu, ya. Ini khusus yang sudah cukup umur.',
	'sudah-ada': 'Email ini sudah terhubung ke akun lain dari penyedia yang sama.', dipakai: 'Akun itu sudah dipakai pengguna lain.'
};
export const load: PageServerLoad = async ({ locals, url }) => {
	const next = aman(url.searchParams.get('next'));
	if (locals.user) redirect(303, next);
	const [c, google, linkedin] = await Promise.all([getConfig(), providerReady('google'), providerReady('linkedin')]);
	return { next, google, linkedin, site: c.site.name, minAge: c.account.minAge, donasi: c.donation.enabled, pesan: PESAN[url.searchParams.get('galat') ?? ''] ?? null };
};
