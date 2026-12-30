import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { env } from '../env.ts';
import * as schema from './schema.ts';

const g = globalThis as { __ngubarPg?: ReturnType<typeof postgres> };
// Simpan di globalThis agar koneksi tidak menumpuk saat hot reload.
export const pg = (g.__ngubarPg ??= postgres(env.databaseUrl, { max: 12, onnotice: () => {} }));
export const db = drizzle(pg, { schema });
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type Db = typeof db | Tx;
export * as t from './schema.ts';
