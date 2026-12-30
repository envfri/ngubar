import { secret } from './config.ts';
import { sha256, token } from './crypto.ts';
import type { Provider } from './db/schema.ts';
import { env } from './env.ts';

const REAL = {
	google: {
		auth: 'https://accounts.google.com/o/oauth2/v2/auth', token: 'https://oauth2.googleapis.com/token',
		info: 'https://openidconnect.googleapis.com/v1/userinfo', id: 'GOOGLE_CLIENT_ID', sec: 'GOOGLE_CLIENT_SECRET', pkce: true
	},
	linkedin: {
		auth: 'https://www.linkedin.com/oauth/v2/authorization', token: 'https://www.linkedin.com/oauth/v2/accessToken',
		info: 'https://api.linkedin.com/v2/userinfo', id: 'LINKEDIN_CLIENT_ID', sec: 'LINKEDIN_CLIENT_SECRET', pkce: false
	}
} as const;
function ep(p: Provider) {
	const b = env.oidcMock;
	return b ? { ...REAL[p], auth: `${b}/${p}/auth`, token: `${b}/${p}/token`, info: `${b}/${p}/userinfo` } : REAL[p];
}
async function creds(p: Provider) {
	if (env.oidcMock) return { id: 'mock', sec: 'mock' };
	const [id, sec] = await Promise.all([secret(REAL[p].id), secret(REAL[p].sec)]);
	return id && sec ? { id, sec } : null;
}
export const providerReady = async (p: Provider) => !!(await creds(p));
export const isProvider = (s: string): s is Provider => s === 'google' || s === 'linkedin';
const redirectUri = (p: Provider) => `${env.origin}/auth/${p}/callback`;

export type Flow = { p: Provider; state: string; verifier: string; next: string };
export async function startFlow(p: Provider, next: string): Promise<{ url: string; flow: Flow } | null> {
	const c = await creds(p);
	if (!c) return null;
	const flow = { p, state: token(24), verifier: token(48), next };
	const e = ep(p), u = new URL(e.auth);
	u.search = new URLSearchParams({
		response_type: 'code', client_id: c.id, redirect_uri: redirectUri(p), scope: 'openid profile email', state: flow.state,
		...(e.pkce ? { code_challenge: sha256(flow.verifier), code_challenge_method: 'S256', prompt: 'select_account' } : {})
	}).toString();
	return { url: u.href, flow };
}

export type Claims = { subject: string; name: string; email: string | null; emailVerified: boolean; picture: string | null };
export async function finishFlow(flow: Flow, code: string): Promise<Claims> {
	const c = await creds(flow.p), e = ep(flow.p);
	if (!c) throw new Error('Penyedia login belum diatur');
	const res = await fetch(e.token, {
		method: 'POST', signal: AbortSignal.timeout(15000),
		headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
		body: new URLSearchParams({
			grant_type: 'authorization_code', code, redirect_uri: redirectUri(flow.p), client_id: c.id, client_secret: c.sec,
			...(e.pkce ? { code_verifier: flow.verifier } : {})
		})
	});
	if (!res.ok) throw new Error(`Penukaran kode ${flow.p} gagal: ${res.status}`);
	const { access_token } = (await res.json()) as { access_token?: string };
	if (!access_token) throw new Error('Token tidak diterima');
	// Profil diambil langsung dari penyedia lewat TLS, jadi tanda tangan ID token tidak perlu diperiksa.
	const r = await fetch(e.info, { headers: { authorization: `Bearer ${access_token}` }, signal: AbortSignal.timeout(15000) });
	if (!r.ok) throw new Error(`Profil ${flow.p} gagal diambil: ${r.status}`);
	const j = (await r.json()) as Record<string, unknown>;
	const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
	const subject = str(j.sub), name = str(j.name) ?? [str(j.given_name), str(j.family_name)].filter(Boolean).join(' ');
	if (!subject || !name) throw new Error('Profil tidak lengkap');
	return {
		subject, name: name.slice(0, 120), email: str(j.email)?.toLowerCase() ?? null,
		emailVerified: j.email_verified === true || j.email_verified === 'true', picture: str(j.picture)
	};
}
