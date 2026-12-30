import { fail, redirect } from '@sveltejs/kit';
import { and, eq, lt } from 'drizzle-orm';
import { renderSVG } from 'uqr';
import { audit } from '#lib/server/audit.ts';
import { getConfig } from '#lib/server/config.ts';
import { checkTotp, decrypt, encrypt, newTotpSecret } from '#lib/server/crypto.ts';
import { db, t } from '#lib/server/db/index.ts';
import { env } from '#lib/server/env.ts';
import { allow } from '#lib/server/ratelimit.ts';
import type { Actions, PageServerLoad } from './$types';
export const load: PageServerLoad = async ({ locals, cookies }) => {
	const u = locals.user!;
	if (u.totpSecret) return { baru: null };
	let secret = '';
	try { secret = decrypt(cookies.get('siap2fa') ?? ''); } catch { /* belum ada */ }
	if (!/^[A-Z2-7]{32}$/.test(secret)) {
		secret = newTotpSecret();
		cookies.set('siap2fa', encrypt(secret), { path: '/admin/2fa', httpOnly: true, sameSite: 'strict', secure: env.secure, maxAge: 1800 });
	}
	const site = (await getConfig()).site.name, uri = `otpauth://totp/${encodeURIComponent(`${site} Admin:${u.email}`)}?secret=${secret}&issuer=${encodeURIComponent(site)}`;
	return { baru: { secret: secret.match(/.{4}/g)!.join(' '), qr: renderSVG(uri, { border: 2 }) } };
};
export const actions: Actions = {
	default: async ({ locals, request, cookies }) => {
		const u = locals.user!, code = String((await request.formData()).get('kode') ?? '').replace(/\s/g, '');
		if (!allow(`2fa:${u.id}`, 8, 900)) return fail(429, { message: 'Terlalu banyak percobaan. Tunggu 15 menit.' });
		let secret: string;
		try { secret = decrypt(u.totpSecret ?? cookies.get('siap2fa') ?? ''); } catch { return fail(400, { message: 'Muat ulang halaman ini, lalu pindai kodenya lagi.' }); }
		const step = checkTotp(secret, code, u.totpLastStep);
		if (step === null) return fail(400, { message: 'Kode salah atau sudah dipakai. Tunggu kode berikutnya.' });
		// Klaim langkah waktu secara atomik supaya satu kode tidak bisa dipakai dua kali.
		const won = await db.update(t.users).set({ totpLastStep: step, ...(u.totpSecret ? {} : { totpSecret: encrypt(secret) }) }).where(and(eq(t.users.id, u.id), lt(t.users.totpLastStep, step))).returning({ id: t.users.id });
		if (!won.length) return fail(400, { message: 'Kode ini sudah dipakai. Tunggu kode berikutnya.' });
		cookies.delete('siap2fa', { path: '/admin/2fa' });
		await db.update(t.sessions).set({ totpAt: new Date() }).where(eq(t.sessions.id, locals.session!.id));
		await audit(u.id, u.totpSecret ? 'admin.masuk' : 'admin.2fa-aktif');
		redirect(303, '/admin');
	}
};
