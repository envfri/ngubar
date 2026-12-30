/**
 * Simbol NGUBAR pada bidang 512x512: dua cangkir yang masing-masing membawa separuh garis miring,
 * lalu bertemu di tengah menjadi huruf N. Satu sumber untuk aplikasi, kartu, bingkai foto, dan scripts/merek.mjs.
 */
export const WARNA = { kuning: '#FFB020', tinta: '#13231C', hijau: '#1F6F54', putih: '#FFFFFF', latar: '#F5F6F1' } as const;
export const TEBAL = 20;
type Bentuk = { d: string; isi: 'putih' | 'hijau' | null; tebal: number; uap?: boolean };
export const SIMBOL: Bentuk[] = [
	{ d: 'M116 214h-8a42 42 0 0 0 0 84h8M396 214h8a42 42 0 0 1 0 84h-8', isi: null, tebal: TEBAL },
	{ d: 'M116 146h86l54 69v100l-54-69v138h-42a44 44 0 0 1-44-44z', isi: 'putih', tebal: TEBAL },
	{ d: 'M396 146h-86v138l-54-69v100l54 69h42a44 44 0 0 0 44-44z', isi: 'hijau', tebal: TEBAL },
	{ d: 'M159 104c-14-14 14-26 0-42M353 104c-14-14 14-26 0-42', isi: null, tebal: 16, uap: true }
];
type Gaya = { garis?: string; kiri?: string; kanan?: string; uap?: boolean };
export const simbol = ({ garis = WARNA.tinta, kiri = WARNA.putih, kanan = WARNA.hijau, uap = true }: Gaya = {}) =>
	`<g stroke="${garis}" stroke-linejoin="round" stroke-linecap="round">${SIMBOL.filter((b) => uap || !b.uap).map((b) => `<path d="${b.d}" fill="${b.isi === 'putih' ? kiri : b.isi === 'hijau' ? kanan : 'none'}" stroke-width="${b.tebal}"/>`).join('')}</g>`;
/** Ubin kuning berbayang, bentuk logo yang utama. */
export const ubin = (isi = simbol()) =>
	`<rect x="12" y="28" width="488" height="472" rx="120" fill="${WARNA.tinta}"/><rect x="19" y="13" width="474" height="460" rx="113" fill="${WARNA.kuning}" stroke="${WARNA.tinta}" stroke-width="14"/>${isi}`;
