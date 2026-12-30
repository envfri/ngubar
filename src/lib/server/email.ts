import { getConfig, secret } from './config.ts';
import { env } from './env.ts';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export function emailHtml(title: string, body: string, url: string, site: string): string {
	return `<!doctype html><html lang="id"><body style="margin:0;background:#F5F6F1;font-family:Arial,sans-serif;color:#13231C">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" style="max-width:480px;background:#fff;border:2px solid #13231C;border-radius:16px" cellpadding="0" cellspacing="0">
<tr><td style="background:#FFB020;padding:16px 24px;border-radius:14px 14px 0 0;font-size:20px;font-weight:bold">${esc(site)}</td></tr>
<tr><td style="padding:24px"><h1 style="margin:0 0 12px;font-size:20px;line-height:1.3">${esc(title)}</h1>
<p style="margin:0 0 20px;font-size:15px;line-height:1.6">${esc(body)}</p>
<a href="${esc(url)}" style="display:inline-block;padding:12px 20px;background:#13231C;color:#FFB020;border-radius:12px;font-weight:bold;text-decoration:none">Buka ${esc(site)}</a></td></tr>
<tr><td style="padding:0 24px 20px;font-size:12px;line-height:1.5;color:#4A5850">Kamu menerima email ini karena punya akun. <a href="${esc(env.origin)}/akun" style="color:#1F6F54">Atur notifikasi</a></td></tr>
</table></td></tr></table></body></html>`;
}

const API = process.env.MAILKETING_URL || 'https://api.mailketing.co.id/api/v2';
export type SendResult = { ok: boolean; skipped?: boolean; retry?: boolean; detail: string };
/**
 * Mailketing API v2: POST /api/v2/send, token di header X-Api-Token.
 * Dokumentasi: https://api.mailketing.co.id/docs/ (v2.0.2)
 * Kode kesalahan: 401 token, 402 kredit habis, 403 domain pengirim belum terverifikasi, 422 isian, 429 terlalu sering.
 */
export async function sendEmail(to: string, subject: string, html: string): Promise<SendResult> {
	const [tok, c] = [await secret('MAILKETING_TOKEN'), (await getConfig()).notify];
	if (!tok || !c.emailFrom) return { ok: false, skipped: true, detail: 'Mailketing belum dihubungkan' };
	let res: Response;
	try {
		res = await fetch(`${API}/send`, {
			method: 'POST', signal: AbortSignal.timeout(20000),
			headers: { 'content-type': 'application/json', accept: 'application/json', 'x-api-token': tok },
			body: JSON.stringify({ from_name: c.emailFromName, from_email: c.emailFrom, recipient: to, subject, content: html })
		});
	} catch (e) {
		return { ok: false, retry: true, detail: `Mailketing tidak bisa dihubungi: ${(e as Error).message}` };
	}
	const text = (await res.text()).slice(0, 400);
	let j: { success?: unknown; message?: unknown; errors?: Record<string, string> } = {};
	try { j = JSON.parse(text); } catch { /* jawaban bukan JSON */ }
	const failed = j.success === false ;
	if (res.ok && !failed) return { ok: true, detail: String(j.message ?? 'Terkirim') };
	const why: Record<number, string> = { 401: 'Token salah', 402: 'Kredit habis', 403: 'Domain pengirim belum terverifikasi', 422: 'Isian ditolak', 429: 'Terlalu sering' };
	return { ok: false, retry: res.status === 429 || res.status >= 500, detail: `${why[res.status] ?? `Status ${res.status}`}: ${[j.message ?? text, ...Object.values(j.errors ?? {})].join('. ')}`.slice(0, 300) };
}

/** Sisa kredit Mailketing, atau null bila belum terhubung atau tidak bisa dibaca. */
export async function emailCredits(): Promise<number | null> {
	const tok = await secret('MAILKETING_TOKEN');
	if (!tok) return null;
	try {
		const r = await fetch(`${API}/credits`, { headers: { 'x-api-token': tok, accept: 'application/json' }, signal: AbortSignal.timeout(5000) });
		const n = Number(((await r.json()) as { data?: { credits?: unknown } }).data?.credits);
		return r.ok && Number.isFinite(n) ? n : null;
	} catch { return null; }
}
