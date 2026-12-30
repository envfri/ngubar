// Buat ulang ikon PWA: node scripts/ikon.mjs
import { Resvg } from '@resvg/resvg-js';
import { writeFileSync } from 'node:fs';
const cangkir = (x, y, s, c = '#13231C') => `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 9h11v5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V9z" fill="${c === '#fff' ? 'none' : '#fff'}"/><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8 3v3M12 3v3"/></g>`;
const svg = (b) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${b}</svg>`;
const biasa = svg(`<rect x="12" y="28" width="488" height="472" rx="120" fill="#13231C"/><rect x="18" y="12" width="476" height="462" rx="114" fill="#FFB020" stroke="#13231C" stroke-width="14"/>${cangkir(68, 52, 16)}`);
const penuh = svg(`<rect width="512" height="512" fill="#FFB020"/>${cangkir(100, 90, 13.4)}`);
writeFileSync('static/ikon.svg', biasa);
for (const [f, s, w] of [['ikon-192', biasa, 192], ['ikon-512', biasa, 512], ['ikon-180', penuh, 180], ['ikon-maskable', penuh, 512], ['lencana', svg(cangkir(10, 10, 20.5, '#fff')), 96]])
	writeFileSync(`static/${f}.png`, new Resvg(s, { fitTo: { mode: 'width', value: w } }).render().asPng());
