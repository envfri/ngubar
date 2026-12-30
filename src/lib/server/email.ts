import { and, count, desc, eq, gt, inArray, isNull, lt, sql } from 'drizzle-orm';
import { getConfig, secret } from './config.ts';
import { hmac, same } from './crypto.ts';
import { db, t } from './db/index.ts';
import { env } from './env.ts';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/**
 * Mailketing mengenali HTML dari tulisan "<html>" persis, jadi elemen itu tidak boleh diberi atribut; bahasanya ditulis di <body>.
 * API-nya tidak punya alamat balasan, sehingga kontak ditulis di kaki email.
 */
export function emailHtml(title: string, body: string, url: string, site: string, { berhenti = '', kontak = '' }: { berhenti?: string; kontak?: string } = {}): string {
	return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(title)}</title></head>
<body lang="id" style="margin:0;background:#F5F6F1;font-family:Arial,sans-serif;color:#13231C">
<div style="display:none;max-height:0;overflow:hidden">${esc(body)}${'&#8199;&#847; '.repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" style="max-width:480px;background:#ffffff;border:2px solid #13231C;border-radius:16px" cellpadding="0" cellspacing="0">
<tr><td style="background:#FFB020;padding:14px 24px;border-radius:14px 14px 0 0;font-size:20px;font-weight:bold"><img src="${esc(env.origin)}/ikon-192.png" width="36" height="36" alt="" style="vertical-align:middle;margin-right:10px;border:0">${esc(site)}</td></tr>
<tr><td style="padding:24px"><h1 style="margin:0 0 12px;font-size:20px;line-height:1.3">${esc(title)}</h1>
<p style="margin:0 0 20px;font-size:15px;line-height:1.6">${esc(body)}</p>
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:#13231C;border-radius:12px"><a href="${esc(url)}" style="display:inline-block;padding:13px 22px;color:#FFB020;font-weight:bold;text-decoration:none">Buka ${esc(site)}</a></td></tr></table></td></tr>
<tr><td style="padding:0 24px 20px;font-size:12px;line-height:1.6;color:#4A5850">Kamu menerima email ini karena punya akun ${esc(site)}. Email ini tidak bisa dibalas.${kontak ? ` Butuh bantuan? <a href="mailto:${esc(kontak)}" style="color:#1F6F54">${esc(kontak)}</a>.` : ''}${berhenti ? `<br><a href="${esc(berhenti)}" style="color:#1F6F54">Berhenti menerima email</a>` : ''}</td></tr>
</table></td></tr></table></body></html>`;
}

// ---------- Tautan berhenti dan alamat webhook: ditandatangani, jadi tidak perlu disimpan ----------
const ttd = (userId: string) => hmac(`berhenti:${userId}`).slice(0, 32);
export const tautanBerhenti = (userId: string) => `${env.origin}/berhenti/${userId}/${ttd(userId)}`;
export const cekBerhenti = (userId: string, s: string) => /^[0-9a-f-]{36}$/.test(userId) && same(ttd(userId), s);
const kunciWebhook = () => hmac('webhook:mailketing').slice(0, 40);
export const alamatWebhook = () => `${env.origin}/api/mailketing/${kunciWebhook()}`;
export const cekWebhook = (s: string) => same(kunciWebhook(), s);

// ---------- Mailketing API v2 ----------
const API = process.env.MAILKETING_URL || 'https://api.mailketing.co.id/api/v2';
/** akun: masalahnya di akun Mailketing (token, kredit, domain), jadi semua email akan gagal sampai diperbaiki. */
export type SendResult = { ok: boolean; skipped?: boolean; retry?: boolean; akun?: boolean; id?: string; detail: string };
const JEDA = 15 * 60e3;
// Mailketing memblokir IP setelah 30 kegagalan per menit. Begitu akunnya bermasalah, berhenti mencoba sebentar.
let jeda: { sampai: number; token: string; dari: string; detail: string } | null = null;
/**
 * POST /send, token di header X-Api-Token. Dokumentasi: https://api.mailketing.co.id/docs/ (v2.0.2)
 * Kode kesalahan: 401 token, 402 kredit habis, 403 domain pengirim belum terverifikasi, 422 isian, 429 terlalu sering.
 */
export async function sendEmail(to: string, subject: string, html: string, paksa = false): Promise<SendResult> {
	const [tok, c] = [await secret('MAILKETING_TOKEN'), (await getConfig()).notify];
	if (!tok || !c.emailFrom) return { ok: false, skipped: true, detail: 'Mailketing belum dihubungkan' };
	// Token atau alamat pengirim yang baru diganti langsung dicoba lagi.
	if (!paksa && jeda && jeda.sampai > Date.now() && jeda.token === tok && jeda.dari === c.emailFrom) return { ok: false, akun: true, detail: jeda.detail };
	let res: Response;
	try {
		res = await fetch(`${API}/send`, {
			method: 'POST', signal: AbortSignal.timeout(20000),
			headers: { 'content-type': 'application/json', accept: 'application/json', 'x-api-token': tok },
			body: JSON.stringify({ from_name: c.emailFromName, from_email: c.emailFrom, recipient: to, subject: subject.replace(/\s+/g, ' ').slice(0, 200), content: html })
		});
	} catch (e) {
		return { ok: false, retry: true, detail: `Mailketing tidak bisa dihubungi: ${(e as Error).message}` };
	}
	const text = (await res.text()).slice(0, 2000);
	let j: { success?: unknown; message?: unknown; data?: { message_id?: unknown } | null; errors?: Record<string, string> } = {};
	try { j = JSON.parse(text); } catch { /* jawaban bukan JSON */ }
	if (res.ok && j.success !== false) { jeda = null; return { ok: true, id: bersihId(j.data?.message_id), detail: String(j.message ?? 'Terkirim') }; }
	const why: Record<number, string> = { 401: 'Token salah', 402: 'Kredit habis', 403: 'Domain pengirim belum terverifikasi', 422: 'Isian ditolak', 429: 'Terlalu sering' };
	const detail = `${why[res.status] ?? `Status ${res.status}`}: ${[j.message ?? text.slice(0, 200), ...Object.values(j.errors ?? {})].join('. ')}`.slice(0, 300), akun = [401, 402, 403, 429].includes(res.status);
	if (akun) jeda = { sampai: Date.now() + (res.status === 429 ? Math.min(600, Number(res.headers.get('retry-after')) || 60) * 1000 : JEDA), token: tok, dari: c.emailFrom, detail };
	return { ok: false, akun, retry: res.status >= 500, detail };
}
const bersihId = (v: unknown) => (typeof v === 'string' && v ? v.replace(/^<|>$/g, '').slice(0, 200) : undefined);
async function ambil<T>(path: string): Promise<T | null> {
	const tok = await secret('MAILKETING_TOKEN');
	if (!tok) return null;
	try {
		const r = await fetch(`${API}${path}`, { headers: { 'x-api-token': tok, accept: 'application/json' }, signal: AbortSignal.timeout(5000) });
		return r.ok ? (((await r.json()) as { data?: T }).data ?? null) : null;
	} catch { return null; }
}
/** Sisa kredit, atau null bila belum terhubung atau tidak bisa dibaca. */
export async function emailCredits(): Promise<number | null> {
	const n = Number((await ambil<{ credits?: unknown }>('/credits'))?.credits ?? NaN);
	return Number.isFinite(n) ? n : null;
}
/** Apakah domain alamat pengirim sudah terverifikasi di Mailketing. null bila tidak bisa dicek. */
export async function pengirimSah(dari: string): Promise<{ sah: boolean; daftar: string[] } | null> {
	const d = await ambil<{ senders?: { email?: string }[] }>('/senders');
	if (!d?.senders) return null;
	const daftar = d.senders.flatMap((s) => (typeof s.email === 'string' ? [s.email.toLowerCase()] : [])), dom = dari.toLowerCase().split('@')[1];
	return { sah: !!dom && daftar.some((e) => e.split('@')[1] === dom), daftar: daftar.slice(0, 20) };
}

// ---------- Catatan pengiriman: tanpa alamat dan isi email, dihapus setelah 30 hari ----------
export const catat = (userId: string, type: string, r: SendResult) => db.insert(t.emailLog).values({ userId, type, status: r.ok ? 'terkirim' : 'gagal', messageId: r.id ?? null, detail: r.ok ? null : r.detail });
export async function kesehatanEmail() {
	const sejak = new Date(Date.now() - 7 * 864e5);
	const [per, [akhir], [mati]] = await Promise.all([
		db.select({ s: t.emailLog.status, n: count() }).from(t.emailLog).where(gt(t.emailLog.createdAt, sejak)).groupBy(t.emailLog.status),
		db.select({ status: t.emailLog.status, detail: t.emailLog.detail, at: t.emailLog.createdAt }).from(t.emailLog).where(inArray(t.emailLog.status, ['terkirim', 'gagal'])).orderBy(desc(t.emailLog.id)).limit(1),
		db.select({ n: count() }).from(t.users).where(sql`${t.users.emailMental} is not null`)
	]);
	const n = (s: string) => per.find((p) => p.s === s)?.n ?? 0;
	return { terkirim: n('terkirim') + n('mental'), gagal: n('gagal'), mental: n('mental'), mati: mati.n, galat: akhir?.status === 'gagal' ? { detail: akhir.detail ?? '', at: akhir.at } : null };
}
export const purgeEmailLog = () => db.delete(t.emailLog).where(lt(t.emailLog.createdAt, new Date(Date.now() - 30 * 864e5)));

/** Alamat yang jelas tidak ada dihentikan seketika. Gangguan sementara (kotak penuh, server sibuk) baru dihentikan setelah tiga kali dalam 30 hari. */
const TIDAK_ADA = /unknown|not exist|no such|not found|invalid (recipient|address|mailbox)|disabled|deactivated|unrouteable|5\.1\.[0-9]|\b550\b/i;
export async function terimaWebhook(p: { type?: unknown; email?: unknown; reason?: unknown; message_id?: unknown }) {
	const email = typeof p.email === 'string' ? p.email.trim().toLowerCase().slice(0, 255) : '';
	if (!email) return;
	const [u] = await db.select({ id: t.users.id }).from(t.users).where(sql`lower(${t.users.email}) = ${email}`);
	if (!u) return;
	if (p.type === 'unsubscribe') { await db.update(t.users).set({ emailOn: false }).where(eq(t.users.id, u.id)); return; }
	if (p.type !== 'bounce') return;
	const alasan = String(p.reason ?? 'Tidak diketahui').replace(/\s+/g, ' ').slice(0, 200), mid = bersihId(p.message_id);
	// Kejadian yang sama bisa dikirim lebih dari sekali; satu email hanya dihitung satu kali.
	const kena = mid ? await db.update(t.emailLog).set({ status: 'mental', detail: alasan }).where(and(eq(t.emailLog.userId, u.id), eq(t.emailLog.messageId, mid), eq(t.emailLog.status, 'terkirim'))).returning({ id: t.emailLog.id }) : [];
	if (!kena.length) {
		if (mid && (await db.select({ id: t.emailLog.id }).from(t.emailLog).where(and(eq(t.emailLog.userId, u.id), eq(t.emailLog.messageId, mid)))).length) return;
		await db.insert(t.emailLog).values({ userId: u.id, type: 'webhook', status: 'mental', messageId: mid ?? null, detail: alasan });
	}
	const [{ n }] = await db.select({ n: count() }).from(t.emailLog).where(and(eq(t.emailLog.userId, u.id), eq(t.emailLog.status, 'mental'), gt(t.emailLog.createdAt, new Date(Date.now() - 30 * 864e5))));
	if (TIDAK_ADA.test(alasan) || n >= 3) await db.update(t.users).set({ emailMental: alasan }).where(and(eq(t.users.id, u.id), isNull(t.users.emailMental)));
}
