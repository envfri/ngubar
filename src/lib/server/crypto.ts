import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes, timingSafeEqual } from 'node:crypto';
import { env } from './env.ts';

const key = (info: string) => Buffer.from(hkdfSync('sha256', env.appKey, 'ngubar', info, 32));
const encKey = key('rahasia'), macKey = key('hmac');

export function encrypt(s: string): string {
	const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', encKey, iv);
	const body = Buffer.concat([c.update(s, 'utf8'), c.final()]);
	return Buffer.concat([iv, c.getAuthTag(), body]).toString('base64');
}
export function decrypt(s: string): string {
	const b = Buffer.from(s, 'base64');
	const d = createDecipheriv('aes-256-gcm', encKey, b.subarray(0, 12));
	d.setAuthTag(b.subarray(12, 28));
	return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
}
/** Kunci khusus cadangan, diturunkan dari APP_KEY. */
export const backupKey = () => key('cadangan');
export const hmac = (s: string) => createHmac('sha256', macKey).update(s).digest('base64url');
export const sha256 = (s: string) => createHash('sha256').update(s).digest('base64url');
export const token = (n = 32) => randomBytes(n).toString('base64url');
export function same(a: string, b: string): boolean {
	const x = Buffer.from(a), y = Buffer.from(b);
	return x.length === y.length && timingSafeEqual(x, y);
}
/** Kode pendek untuk tautan ajakan, tanpa huruf yang mirip. Tanpa x, karena font mengubah "7x2" menjadi tanda kali. */
export function code(n = 8): string {
	const abc = 'abcdefghjkmnpqrstuvwyz23456789';
	let r = '';
	while (r.length < n) for (const b of randomBytes(n * 2)) if (b < 240 && r.length < n) r += abc[b % 30];
	return r;
}

// TOTP (RFC 6238) untuk masuk ke admin
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function newTotpSecret(): string {
	return [...randomBytes(32)].map((b) => B32[b & 31]).join('');
}
function b32(s: string): Buffer {
	let bits = '';
	for (const ch of s) bits += B32.indexOf(ch).toString(2).padStart(5, '0');
	return Buffer.from(bits.match(/.{8}/g)!.map((x) => parseInt(x, 2)));
}
export function totp(secret: string, step: number): string {
	const m = Buffer.alloc(8);
	m.writeBigUInt64BE(BigInt(step));
	const h = createHmac('sha1', b32(secret)).update(m).digest();
	const o = h[19] & 15;
	return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
}
/** Mengembalikan langkah waktu yang cocok, atau null. Langkah lama ditolak agar kode tidak bisa dipakai ulang. */
export function checkTotp(secret: string, input: string, lastStep: number, now = Date.now()): number | null {
	if (!/^\d{6}$/.test(input)) return null;
	const s = Math.floor(now / 30000);
	for (const t of [s, s - 1, s + 1]) if (t > lastStep && same(totp(secret, t), input)) return t;
	return null;
}
