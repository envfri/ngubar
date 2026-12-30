import { eq } from 'drizzle-orm';
import { token } from '#lib/server/crypto.ts';
import { db, t } from '#lib/server/db/index.ts';
import { takeGoogle } from '#lib/server/google.ts';
import { allow } from '#lib/server/ratelimit.ts';
import type { RequestHandler } from './$types';

/**
 * Halaman kecil berisi komponen foto Google, dimuat di dalam bingkai.
 * Dipisah supaya kebijakan keamanan halaman utama tidak perlu dilonggarkan untuk skrip Google.
 */
export const GET: RequestHandler = async ({ params, locals }) => {
	const [p] = /^[0-9a-f-]{36}$/.test(params.id) ? await db.select().from(t.places).where(eq(t.places.id, params.id)) : [];
	const key = p?.status === 'active' && allow(`google:${locals.user!.id}`, 60, 3600) ? await takeGoogle() : null;
	const nonce = token(16), D = 0.004; // sekitar 450 meter: cukup untuk selisih titik, tidak sampai cabang lain
	const data = key ? { q: `${p.name}, ${p.area}`, b: { north: p.lat + D, south: p.lat - D, east: p.lng + D, west: p.lng - D } } : null;
	const json = JSON.stringify(data).replace(/</g, '\\u003c');
	const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Foto dari Google Maps</title>
<style nonce="${nonce}">html,body{margin:0;background:transparent}gmp-place-details-compact{width:100%;max-width:500px;color-scheme:light;font-family:system-ui,sans-serif}</style></head><body><main id="m"></main>
<script nonce="${nonce}">
const d=${json}, kirim=(google,px)=>parent.postMessage({google,px},location.origin);
let selesai=false; const gagal=()=>{ if(!selesai){ selesai=true; kirim('gagal'); } };
window.gm_authFailure=gagal;
window.mulai=async()=>{ try{
	const {Place}=await google.maps.importLibrary('places');
	const {places}=await Place.searchByText({textQuery:d.q,fields:['id'],locationRestriction:d.b,maxResultCount:1,language:'id',region:'id'});
	if(!places||!places.length) return gagal();
	const e=document.createElement('gmp-place-details-compact'); e.setAttribute('orientation', innerWidth<360?'vertical':'horizontal');
	const r=document.createElement('gmp-place-details-place-request'); r.setAttribute('place',places[0].id); e.append(r);
	for(const n of ['media','name','rating','type','open-now-status','attribution']) e.append(document.createElement('gmp-place-'+n));
	e.addEventListener('gmp-load',()=>{ selesai=true; new ResizeObserver(()=>kirim('tinggi',Math.ceil(document.getElementById('m').getBoundingClientRect().height))).observe(document.getElementById('m')); });
	e.addEventListener('gmp-error',gagal); document.getElementById('m').append(e);
}catch(x){ console.warn(x); gagal(); } };
if(d) setTimeout(gagal,12000); else gagal();
</script>${key ? `<script nonce="${nonce}" async src="https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly&loading=async&language=id&region=ID&callback=mulai"></script>` : ''}</body></html>`;
	return new Response(html, { headers: {
		'content-type': 'text/html; charset=utf-8', 'cache-control': 'private, no-store',
		// Sesuai panduan CSP Maps JavaScript API.
		'content-security-policy': `default-src 'none'; script-src 'nonce-${nonce}' 'strict-dynamic' https: 'unsafe-eval' blob:; img-src 'self' https://*.googleapis.com https://*.gstatic.com https://*.google.com https://*.googleusercontent.com data:; frame-src https://*.google.com; connect-src 'self' https://*.googleapis.com https://*.google.com https://*.gstatic.com data: blob:; font-src https://fonts.gstatic.com; style-src 'nonce-${nonce}' https://fonts.googleapis.com; worker-src blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'self'`
	} });
};
