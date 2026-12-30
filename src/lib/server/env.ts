import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

if (process.env.NODE_ENV !== 'production' && existsSync('.env')) process.loadEnvFile('.env');

function need(k: string): string {
	const v = process.env[k]?.trim();
	if (!v) throw new Error(`Variabel lingkungan ${k} belum diisi. Lihat .env.example.`);
	return v;
}
const origin = need('ORIGIN').replace(/\/$/, '');
const local = /^(localhost|127\.0\.0\.1)$/.test(new URL(origin).hostname);
const appKey = need('APP_KEY');
if (appKey.length < 32) throw new Error('APP_KEY minimal 32 karakter. Buat dengan: openssl rand -hex 32');

export const env = {
	databaseUrl: need('DATABASE_URL'),
	appKey,
	origin,
	secure: origin.startsWith('https://'),
	local,
	ownerEmail: process.env.OWNER_EMAIL?.trim().toLowerCase() || null,
	dataDir: resolve(process.env.DATA_DIR || './data'),
	// Penyedia login tiruan hanya pernah berlaku di localhost.
	oidcMock: local ? process.env.OIDC_MOCK_BASE?.trim() || null : null
};
