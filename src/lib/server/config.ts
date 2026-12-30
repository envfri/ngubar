import { desc, eq } from 'drizzle-orm';
import { configSchema, defaultConfig, type Config } from '../shared/config.ts';
import { decrypt, encrypt } from './crypto.ts';
import { db, t } from './db/index.ts';

let cached: { at: number; version: number; data: Config } | null = null;

export async function getConfig(): Promise<Config> {
	return (await getConfigVersion()).data;
}
export async function getConfigVersion() {
	if (cached && Date.now() - cached.at < 5000) return cached;
	const [row] = await db.select().from(t.configVersions).orderBy(desc(t.configVersions.id)).limit(1);
	const parsed = row ? configSchema.safeParse(row.data) : null;
	if (parsed && !parsed.success) console.error('Konfigurasi tersimpan tidak valid, memakai bawaan:', parsed.error.message);
	cached = { at: Date.now(), version: row?.id ?? 0, data: parsed?.success ? parsed.data : defaultConfig() };
	return cached;
}
export async function saveConfig(data: Config, note: string, byId: string | null) {
	const [row] = await db.insert(t.configVersions).values({ data, note, byId }).returning({ id: t.configVersions.id });
	cached = null;
	return row.id;
}

// Rahasia: terenkripsi di database, dengan cadangan dari variabel lingkungan.
export const SECRET_KEYS = [
	'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'LINKEDIN_CLIENT_ID', 'LINKEDIN_CLIENT_SECRET',
	'GOOGLE_MAPS_KEY', 'TURNSTILE_SITE_KEY', 'TURNSTILE_SECRET', 'MAILKETING_TOKEN',
	'R2_ACCOUNT_ID', 'R2_BUCKET', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY',
	'VAPID_PUBLIC', 'VAPID_PRIVATE'
] as const;
export type SecretKey = (typeof SECRET_KEYS)[number];

let secretCache: { at: number; map: Map<string, string> } | null = null;
async function loadSecrets() {
	if (secretCache && Date.now() - secretCache.at < 15000) return secretCache.map;
	const map = new Map<string, string>();
	for (const r of await db.select().from(t.secrets)) {
		try { map.set(r.key, decrypt(r.value)); }
		catch { console.error(`Rahasia ${r.key} tidak bisa dibuka. Apakah APP_KEY berubah?`); }
	}
	secretCache = { at: Date.now(), map };
	return map;
}
export async function secret(k: SecretKey): Promise<string | null> {
	return (await loadSecrets()).get(k) || process.env[k]?.trim() || null;
}
export async function secretSource(k: SecretKey): Promise<'db' | 'env' | null> {
	return (await loadSecrets()).has(k) ? 'db' : process.env[k]?.trim() ? 'env' : null;
}
export async function setSecret(k: SecretKey, v: string | null) {
	if (v === null) await db.delete(t.secrets).where(eq(t.secrets.key, k));
	else await db.insert(t.secrets).values({ key: k, value: encrypt(v) })
		.onConflictDoUpdate({ target: t.secrets.key, set: { value: encrypt(v), updatedAt: new Date() } });
	secretCache = null;
}
