// Terapkan migrasi database. Dijalankan sebelum aplikasi (lihat deploy/ngubar.service).
import { existsSync } from 'node:fs';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
if (existsSync('.env')) process.loadEnvFile('.env');
const pg = postgres(process.env.DATABASE_URL, { max: 1, onnotice: () => {} });
try {
	const ext = (await pg`select extname from pg_extension`).map((r) => r.extname);
	for (const e of ['postgis', 'pg_trgm']) if (!ext.includes(e)) {
		try { await pg.unsafe(`create extension if not exists ${e}`); }
		catch { console.error(`Ekstensi ${e} belum ada. Jalankan sebagai postgres: create extension ${e};`); process.exit(1); }
	}
	await migrate(drizzle(pg), { migrationsFolder: 'drizzle' });
	console.log('Database siap.');
} finally { await pg.end(); }
