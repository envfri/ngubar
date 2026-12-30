import { Resvg } from '@resvg/resvg-js';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { AUDIENCE } from '../shared/rules.ts';
import { hariLengkap, rentang } from '../shared/time.ts';
import type { Kartu } from './invitations.ts';
import { env } from './env.ts';

const DIR = [resolve('assets/fonts'), resolve(import.meta.dirname, '../../../assets/fonts')].find(existsSync) ?? resolve('assets/fonts');
const fontFiles = ['500', '700', '800'].map((w) => join(DIR, `PlusJakartaSans-${w}.ttf`));
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Lebar huruf rata-rata Plus Jakarta Sans tebal, cukup untuk memecah baris.
const lebar = (s: string, size: number) => [...s].reduce((n, c) => n + (/[ilIj.,'!|:;]/.test(c) ? 0.3 : /[mwMW]/.test(c) ? 0.88 : /[A-Z]/.test(c) ? 0.7 : c === ' ' ? 0.26 : 0.58), 0) * size;
function baris(s: string, size: number, max: number, lines: number): string[] {
	const out: string[] = [];
	let cur = '';
	for (const w of s.split(/\s+/)) {
		if (lebar(cur ? `${cur} ${w}` : w, size) <= max) { cur = cur ? `${cur} ${w}` : w; continue; }
		if (cur) out.push(cur);
		cur = w;
		while (lebar(cur, size) > max) { let n = cur.length - 1; while (n > 1 && lebar(cur.slice(0, n), size) > max) n--; out.push(cur.slice(0, n)); cur = cur.slice(n); }
	}
	if (cur) out.push(cur);
	if (out.length > lines) { out.length = lines; out[lines - 1] = out[lines - 1].replace(/\W*\w*$/, '') + '…'; }
	return out;
}
const T = (x: number, y: number, size: number, w: number, s: string, fill = '#13231C', extra = '') =>
	`<text x="${x}" y="${y}" font-size="${size}" font-weight="${w}" fill="${fill}" ${extra}>${esc(s)}</text>`;
const I = {
	pin: '<path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z"/><circle cx="12" cy="11" r="2"/>',
	jam: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>',
	orang: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'
};
const ikon = (k: keyof typeof I, x: number, y: number, s: number) =>
	`<g transform="translate(${x} ${y}) scale(${s / 24})" fill="none" stroke="#13231C" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${I[k]}</g>`;

/** Kartu undangan: "story" 1080x1350 untuk dibagikan, "og" 1200x630 untuk pratinjau tautan. */
export function cardSvg(k: Kartu, kind: 'story' | 'og', site: string): string {
	const judul = k.description || 'Temenin ngopi santai, yuk.';
	const link = `${new URL(env.origin).host}/a/${k.code}`;
	const sisa = k.status !== 'open' ? 'Sudah selesai' : k.left ? `${k.left} tempat` : 'Penuh';
	const info = (x: number, y: number, w: number, s: number) => {
		let ks = s;
		while (ks > s * 0.66 && lebar(k.place.name, ks) > w - s * 3.4) ks--;
		const kafe = baris(k.place.name, ks, w - s * 3.4, 1)[0];
		const row = s * 1.75;
		return `<rect x="${x}" y="${y}" width="${w}" height="${row * 3 + s * 1.1}" rx="${s * 0.9}" fill="#fff" stroke="#13231C" stroke-width="5"/>
${ikon('pin', x + s * 0.8, y + s * 0.85, s * 1.15)}${T(x + s * 2.5, y + s * 1.8, ks, 800, kafe)}
${ikon('jam', x + s * 0.8, y + s * 0.85 + row, s * 1.15)}${T(x + s * 2.5, y + s * 1.8 + row, s * 0.86, 700, `${hariLengkap(k.startsAt)} · ${rentang(k.startsAt, k.endsAt)}`)}
${ikon('orang', x + s * 0.8, y + s * 0.85 + row * 2, s * 1.15)}${T(x + s * 2.5, y + s * 1.8 + row * 2, s * 0.86, 700, `${AUDIENCE[k.audience]} · 18+`)}`;
	};
	const label = `${site.toUpperCase()} · NGOPI BARENG`;
	const chip = (x: number, y: number, s: number, txt: string, dark: boolean) => {
		const w = lebar(txt, s) + s * 1.6;
		return { w, svg: `<rect x="${x}" y="${y}" width="${w}" height="${s * 2}" rx="${s * 0.55}" fill="${dark ? '#13231C' : '#fff'}" stroke="#13231C" stroke-width="4"/>${T(x + w / 2, y + s * 1.36, s, 800, txt, dark ? '#FFB020' : '#13231C', 'text-anchor="middle"')}` };
	};
	const open = (w: number, h: number) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="Plus Jakarta Sans">`;
	if (kind === 'og') {
		const lines = baris(judul, 60, 1000, 2);
		const right = chip(0, 0, 26, sisa, false).w;
		return `${open(1200, 630)}<rect width="1200" height="630" fill="#1F6F54"/>
<rect x="50" y="52" width="1100" height="540" rx="40" fill="#13231C"/><rect x="50" y="38" width="1100" height="540" rx="40" fill="#FFB020" stroke="#13231C" stroke-width="5"/>
${chip(90, 76, 24, label, true).svg}${chip(1110 - right, 74, 26, sisa, false).svg}
${lines.map((l, i) => T(90, 212 + i * 70, 60, 800, l, '#13231C', 'letter-spacing="-1.5"')).join('')}
${info(90, lines.length > 1 ? 316 : 262, 1020, 34)}
${lines.length > 1 ? '' : T(90, 545, 28, 700, `Diajak oleh ${k.host.nama}`)}</svg>`;
	}
	// Judul pendek ditulis lebih besar supaya kartunya tetap penuh.
	const size = [128, 112, 92].find((n) => baris(judul, n, 800, 9).length <= (n === 128 ? 2 : n === 112 ? 3 : 4)) ?? 80, step = size * 1.1;
	const lines = baris(judul, size, 800, 4);
	const top = 260 + size * 0.85, after = Math.max(top + (lines.length - 1) * step + 60, 640);
	const right = chip(0, 0, 32, sisa, false).w;
	return `${open(1080, 1350)}<rect width="1080" height="1350" fill="#1F6F54"/>
<g transform="rotate(-1.5 540 675)"><rect x="70" y="112" width="940" height="1140" rx="56" fill="#13231C"/>
<clipPath id="c"><rect x="70" y="92" width="940" height="1140" rx="56"/></clipPath>
<g clip-path="url(#c)"><rect x="70" y="92" width="940" height="1140" fill="#FFB020"/><rect x="70" y="1112" width="940" height="120" fill="#13231C"/></g>
<rect x="70" y="92" width="940" height="1140" rx="56" fill="none" stroke="#13231C" stroke-width="6"/>
${chip(130, 150, 28, label, true).svg}${chip(950 - right, 146, 32, sisa, false).svg}
${lines.map((l, i) => T(130, top + i * step, size, 800, l, '#13231C', 'letter-spacing="-3"')).join('')}
${info(130, after, 820, 42)}
<circle cx="172" cy="1040" r="40" fill="#D7E9F7" stroke="#13231C" stroke-width="5"/>${T(172, 1052, 32, 800, k.host.inisial, '#13231C', 'text-anchor="middle"')}
${T(234, 1034, 36, 800, `Diajak oleh ${k.host.nama}`)}${T(234, 1076, 28, 700, k.host.linkedin ? 'LinkedIn tertaut' : 'Gabung lewat tautan di bawah')}
${T(130, 1184, 32, 700, 'Gabung lewat', '#fff')}${T(950, 1184, 32, 800, link, '#FFB020', 'text-anchor="end"')}</g></svg>`;
}
export const renderCard = (k: Kartu, kind: 'story' | 'og', site: string): Buffer =>
	Buffer.from(new Resvg(cardSvg(k, kind, site), { font: { fontFiles, loadSystemFonts: false, defaultFontFamily: 'Plus Jakarta Sans' } }).render().asPng());
