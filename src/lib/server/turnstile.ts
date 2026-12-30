import { getConfig, secret } from './config.ts';
export async function turnstileKey(): Promise<string | null> {
	if (!(await getConfig()).safety.turnstile) return null;
	return (await secret('TURNSTILE_SECRET')) ? secret('TURNSTILE_SITE_KEY') : null;
}
/** Lolos bila Turnstile dimatikan atau belum dihubungkan; admin melihat peringatannya di Ringkasan. */
export async function passTurnstile(form: FormData, ip: string): Promise<boolean> {
	if (!(await turnstileKey())) return true;
	const response = String(form.get('cf-turnstile-response') ?? '');
	if (!response) return false;
	try {
		const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
			method: 'POST', signal: AbortSignal.timeout(8000),
			body: new URLSearchParams({ secret: (await secret('TURNSTILE_SECRET'))!, response, remoteip: ip })
		});
		return ((await r.json()) as { success?: boolean }).success === true;
	} catch (e) {
		console.error('Turnstile tidak bisa dihubungi:', e);
		return false;
	}
}
