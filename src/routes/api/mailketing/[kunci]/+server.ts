import { cekWebhook, terimaWebhook } from '#lib/server/email.ts';
import type { RequestHandler } from './$types';
/** Webhook Mailketing untuk email mental dan berhenti berlangganan. Mailketing tidak menandatangani kirimannya, jadi pengamannya adalah kunci di alamat ini. */
export const POST: RequestHandler = async ({ params, request }) => {
	if (!cekWebhook(params.kunci)) return new Response('Tidak ditemukan', { status: 404 });
	const teks = (await request.text()).slice(0, 10000);
	let p: unknown;
	try { p = JSON.parse(teks); } catch { return new Response('Bukan JSON', { status: 400 }); }
	if (p && typeof p === 'object') await terimaWebhook(p);
	return new Response('ok');
};
