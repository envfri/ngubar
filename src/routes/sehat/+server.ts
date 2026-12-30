import { pg } from '#lib/server/db/index.ts';
import type { RequestHandler } from './$types';
export const GET: RequestHandler = async () => {
	try { await pg`select 1`; return new Response('ok', { headers: { 'cache-control': 'no-store' } }); }
	catch { return new Response('database', { status: 503 }); }
};
