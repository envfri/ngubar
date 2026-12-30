import { baris } from './teks.ts';
import { tglZona, type Zona } from './time.ts';

const TINTA = ['#1F6F54', '#B4481E', '#1557C9', '#A2195B', '#6A3FA0', '#8A6200'];
const BL = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'];
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const hash = (s: string) => [...s].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 7);

/** "Kopi Kenangan - Ruko Tebet Barat" cukup ditulis "Kopi Kenangan"; areanya sudah tertulis di bawahnya. */
export const tanpaCabang = (s: string) => s.split(/\s+[-–—|]\s+/)[0] || s;

/** Nama kafe untuk stempel: huruf besar, paling banyak dua baris. */
export const stempelKafe = (s: string) => baris(tanpaCabang(s).toUpperCase(), 19, 158, 2);
export const tanggalStempel = (x: Date | string, z: Zona = 'WIB') => { const [y, m, d] = tglZona(x, z).split('-'); return `${d} ${BL[Number(m) - 1]} ${y}`; };

/** Isi SVG satu stempel, 240x240. Warna, bentuk, dan kemiringannya selalu sama untuk kafe yang sama. */
export function stempel(c: { place: string; area: string; last: Date | string; n: number; tz?: Zona }): string {
	const h = hash(c.place + c.area), w = TINTA[h % TINTA.length], miring = ((h >> 4) % 17) - 8, bentuk = (h >> 9) % 3;
	const nama = stempelKafe(c.place), y0 = nama.length > 1 ? 122 : 133;
	const bingkai = bentuk === 0
		? `<circle cx="120" cy="120" r="106" stroke-width="6"/><circle cx="120" cy="120" r="94" stroke-width="2.5" stroke-dasharray="7 5"/>`
		: bentuk === 1
			? `<rect x="16" y="26" width="208" height="188" rx="26" stroke-width="6"/><rect x="28" y="38" width="184" height="164" rx="17" stroke-width="2.5"/>`
			: `<path d="M${Array.from({ length: 12 }, (_, i) => { const a = (i * Math.PI) / 6 - Math.PI / 12; return `${(120 + 110 * Math.cos(a)).toFixed(1)} ${(120 + 110 * Math.sin(a)).toFixed(1)}`; }).join('L')}Z" stroke-width="6" stroke-linejoin="round"/><circle cx="120" cy="120" r="93" stroke-width="2.5"/>`;
	const t = (yy: number, s: number, b: number, x: string, extra = '') => `<text x="120" y="${yy}" font-size="${s}" font-weight="${b}" text-anchor="middle" fill="${w}" stroke="none" ${extra}>${esc(x)}</text>`;
	return `<g transform="rotate(${miring} 120 120)" fill="none" stroke="${w}">${bingkai}
<g transform="translate(96 44) scale(2)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 9h11v5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V9z"/><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8 3v3M12 3v3"/></g>
${nama.map((x, i) => t(y0 + i * 22, 19, 800, x)).join('')}${c.area ? t(y0 + nama.length * 22, 14, 700, c.area) : ''}${t(190, 14, 700, `${tanggalStempel(c.last, c.tz)}${c.n > 1 ? ` · ${c.n}×` : ''}`, 'letter-spacing="1"')}</g>`;
}

export const TINGKAT = [
	{ n: 1, nama: 'Tamu pertama' }, { n: 3, nama: 'Pencicip' }, { n: 5, nama: 'Penjelajah' }, { n: 10, nama: 'Langganan kota' }, { n: 25, nama: 'Duta kopi' }, { n: 50, nama: 'Legenda meja' }
];
export const tingkat = (n: number) => ({ kini: [...TINGKAT].reverse().find((t) => n >= t.n) ?? null, nanti: TINGKAT.find((t) => n < t.n) ?? null });
