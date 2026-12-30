import { json } from '@sveltejs/kit';
import { getConfig } from '#lib/server/config.ts';
import { daftarKota } from '#lib/server/places.ts';
import type { RequestHandler } from './$types';
/** Kota dan kabupaten yang punya kafe, beserta titik tengahnya. Dipakai untuk memilih kota di peta. */
export const GET: RequestHandler = async () => json(await daftarKota(await getConfig()), { headers: { 'cache-control': 'private, max-age=600' } });
