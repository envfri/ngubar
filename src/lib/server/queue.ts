import { PgBoss } from 'pg-boss';
import { env } from './env.ts';
const g = globalThis as { __ngubarBoss?: PgBoss };
export const boss = (g.__ngubarBoss ??= new PgBoss({ connectionString: env.databaseUrl, max: 4 }));
export type Deliver = { userId: string; type: string; title: string; body: string; url: string; push: boolean; email: boolean; at?: number; coba?: number };
export async function enqueue(job: Deliver, tundaDetik = 0) {
	try { await boss.send('kirim', job, { retryLimit: 4, retryDelay: 30, retryBackoff: true, expireInSeconds: 120, ...(tundaDetik ? { startAfter: tundaDetik } : {}) }); }
	catch (e) { console.error('Antrean notifikasi gagal:', e); }
}
