import { fail, redirect } from '@sveltejs/kit';
import { gantiSandi, MIN_SANDI, punyaSandi } from '#lib/server/local.ts';
import { audit } from '#lib/server/audit.ts';
import { COOKIE, readSession } from '#lib/server/auth.ts';
import { allow } from '#lib/server/ratelimit.ts';
import type { Actions, PageServerLoad } from './$types';
export const load: PageServerLoad = async ({ locals, cookies }) => {
	if (!(await punyaSandi(locals.user!.id))) redirect(303, '/akun');
	return { wajib: !!(await readSession(cookies.get(COOKIE)))?.gantiSandi, min: MIN_SANDI, email: locals.user!.email };
};
export const actions: Actions = {
	default: async ({ locals, request }) => {
		const u = locals.user!, f = await request.formData(), s = (k: string) => String(f.get(k) ?? '').slice(0, 200);
		if (!allow(`sandi:${u.id}`, 8, 900)) return fail(429, { salah: 'Terlalu sering mencoba. Tunggu 15 menit.' });
		if (s('baru') !== s('ulang')) return fail(400, { salah: 'Kedua kata sandi baru belum sama.' });
		const g = await gantiSandi(u, locals.session!.id, s('lama'), s('baru'));
		if (g) return fail(400, { salah: g });
		await audit(u.id, 'akun.sandi-diganti', u.id);
		redirect(303, u.onboardedAt ? '/akun' : '/daftar');
	}
};
