import { eq } from 'drizzle-orm';
import { generateVAPIDKeys, sendNotification } from 'web-push';
import { secret, setSecret } from './config.ts';
import { db, t } from './db/index.ts';
import { env } from './env.ts';

/** Kunci VAPID dibuat sekali secara otomatis, lalu disimpan terenkripsi. */
export async function vapidPublic(): Promise<string> {
	const pub = await secret('VAPID_PUBLIC');
	if (pub && (await secret('VAPID_PRIVATE'))) return pub;
	const k = generateVAPIDKeys();
	await setSecret('VAPID_PRIVATE', k.privateKey);
	await setSecret('VAPID_PUBLIC', k.publicKey);
	return k.publicKey;
}

export async function sendPush(userId: string, payload: { title: string; body: string; url: string; tag: string }) {
	const subs = await db.select().from(t.pushSubs).where(eq(t.pushSubs.userId, userId));
	if (!subs.length) return;
	const publicKey = await vapidPublic(), privateKey = (await secret('VAPID_PRIVATE'))!;
	const subject = env.secure ? env.origin : 'mailto:admin@localhost.test';
	await Promise.all(subs.map(async (s) => {
		try {
			await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload),
				{ vapidDetails: { subject, publicKey, privateKey }, TTL: 3600 * 6, timeout: 10000 });
		} catch (e) {
			const code = (e as { statusCode?: number }).statusCode;
			if (code === 404 || code === 410) await db.delete(t.pushSubs).where(eq(t.pushSubs.endpoint, s.endpoint));
			else console.error('Push gagal:', code ?? (e as Error).message);
		}
	}));
}

/** Endpoint push datang dari browser; batasi ke layanan push yang dikenal supaya server tidak bisa disuruh memanggil alamat internal. */
export function validEndpoint(u: string): boolean {
	try {
		const { protocol, hostname: h } = new URL(u);
		return protocol === 'https:' && ['.googleapis.com', '.mozilla.com', '.push.apple.com', '.notify.windows.com'].some((s) => h.endsWith(s)) && u.length < 1000;
	} catch { return false; }
}
