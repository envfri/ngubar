import { error, redirect } from '@sveltejs/kit';
import { env } from '#lib/server/env.ts';
import { encrypt } from '#lib/server/crypto.ts';
import { aman } from '#lib/server/next.ts';
import { isProvider, startFlow } from '#lib/server/oidc.ts';
import { allow } from '#lib/server/ratelimit.ts';
import type { RequestHandler } from './$types';
export const GET: RequestHandler = async ({ params, url, cookies, getClientAddress }) => {
	if (!isProvider(params.p)) error(404, 'Tidak ditemukan');
	if (!allow(`auth:${getClientAddress()}`, 30, 600)) error(429, 'Terlalu sering mencoba. Tunggu beberapa menit.');
	const f = await startFlow(params.p, aman(url.searchParams.get('next')));
	if (!f) error(503, 'Login ini belum diatur');
	cookies.set('masuk', encrypt(JSON.stringify(f.flow)), { path: '/auth', httpOnly: true, sameSite: 'lax', secure: env.secure, maxAge: 600 });
	redirect(303, f.url, { external: true });
};
