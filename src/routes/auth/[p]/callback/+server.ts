import { isRedirect, redirect } from '@sveltejs/kit';
import { createSession } from '#lib/server/auth.ts';
import { getConfig } from '#lib/server/config.ts';
import { decrypt, same } from '#lib/server/crypto.ts';
import { finishFlow, type Flow } from '#lib/server/oidc.ts';
import { loginWith } from '#lib/server/users.ts';
import type { RequestHandler } from './$types';
export const GET: RequestHandler = async ({ params, url, cookies, locals, request }) => {
	const back = (g: string): never => redirect(303, locals.user?.onboardedAt ? `/akun?galat=${g}` : locals.user ? `/daftar?galat=${g}` : `/masuk?galat=${g}`);
	const raw = cookies.get('masuk');
	cookies.delete('masuk', { path: '/auth' });
	let flow: Flow | null = null;
	try { flow = raw ? JSON.parse(decrypt(raw)) : null; } catch { /* cookie rusak */ }
	const state = url.searchParams.get('state') ?? '', code = url.searchParams.get('code');
	if (!flow || flow.p !== params.p || !same(flow.state, state)) return back('gagal');
	if (!code) return back('batal');
	try {
		const claims = await finishFlow(flow, code);
		const r = await loginWith(flow.p, claims, locals.user, (await getConfig()).site.registrationOpen);
		if (!r.ok) return back(r.error);
		if (!locals.user || locals.user.id !== r.user.id) await createSession(r.user.id, cookies, request.headers.get('user-agent'));
		redirect(303, r.user.onboardedAt ? (locals.user ? '/akun?tertaut=1' : flow.next) : `/daftar?next=${encodeURIComponent(flow.next)}`);
	} catch (e) {
		if (isRedirect(e)) throw e;
		console.error('Masuk gagal:', e);
		return back('gagal');
	}
};
