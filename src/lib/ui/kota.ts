import { jarakKm } from '../shared/rules.ts';
export type Kota = { name: string; lat: number; lng: number; n: number };
const K = 'ngubar-kota';
/** Kota pilihan disimpan di perangkat ini saja. */
export function bacaKota(): Kota | null {
	try { const k = JSON.parse(localStorage.getItem(K) ?? 'null'); return k && typeof k.name === 'string' && Number.isFinite(k.lat) && Number.isFinite(k.lng) ? k : null; } catch { return null; }
}
export function simpanKota(k: Kota | null) { try { if (k) localStorage.setItem(K, JSON.stringify(k)); else localStorage.removeItem(K); } catch { /* penyimpanan dimatikan */ } }
let isi: Promise<Kota[]> | null = null;
export const semuaKota = () => (isi ??= fetch('/api/kota').then((r) => { if (!r.ok) throw new Error(); return r.json(); }).catch((e) => { isi = null; throw e; }));
/** Kota dengan titik tengah terdekat, atau null bila posisinya jauh dari mana pun. */
export function kotaTerdekat(p: { lat: number; lng: number }, all: Kota[]): Kota | null {
	const [k] = all.map((x) => ({ x, d: jarakKm(p, x) })).sort((a, b) => a.d - b.d);
	return k && k.d < 150 ? k.x : null;
}
/** Kota tetangga yang dekat ikut tampil, supaya pinggiran kota tidak terpotong. */
export const diKota = (p: { lat: number; lng: number; city: string }, k: Kota) => p.city === k.name || jarakKm(p, k) <= 25;
