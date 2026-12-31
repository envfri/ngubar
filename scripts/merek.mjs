// Buat ulang semua aset merek: node scripts/merek.mjs
//   static/  ikon, gambar pratinjau, dan ilustrasi yang dipakai aplikasi
//   merek/   logo, sosmed, dan cetak untuk dipakai di luar aplikasi
import { Resvg } from '@resvg/resvg-js';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { simbol, ubin, WARNA as W } from '../src/lib/shared/merek.ts';

const TULISAN = JSON.parse(readFileSync(new URL('tulisan-merek.json', import.meta.url), 'utf8'));
const fontFiles = ['500', '700', '800'].map((w) => `assets/fonts/PlusJakartaSans-${w}.ttf`);
const svg = (w, h, isi) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${isi}</svg>`;
const tulis = (f, d) => { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, d); };
const png = (s, w) => new Resvg(s, { fitTo: w ? { mode: 'width', value: w } : { mode: 'original' }, font: { fontFiles, loadSystemFonts: false, defaultFontFamily: 'Plus Jakarta Sans' } }).render().asPng();
const g = (x, y, s, isi) => `<g transform="translate(${x} ${y}) scale(${s})">${isi}</g>`;
const T = (x, y, s, t, warna = W.tinta, o = '') => `<text x="${x}" y="${y}" font-family="Plus Jakarta Sans" font-size="${s}" font-weight="800" fill="${warna}" letter-spacing="${-s * 0.03}" ${o}>${t}</text>`;
const ukur = (t, s) => new Resvg(svg(4000, 200, T(0, 100, s, t)), { font: { fontFiles, loadSystemFonts: false, defaultFontFamily: 'Plus Jakarta Sans' } }).getBBox().width;
const garis = (w) => `stroke="${W.tinta}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
/** Tulisan yang sudah menjadi bentuk, jadi tidak butuh font terpasang. */
const kata = (t, x, y, tinggi, warna) => g(x, y, tinggi / 100, `<path d="${TULISAN[t].d}" fill="${warna}"/>`);
const lebar = (t, tinggi) => (TULISAN[t].lebar * tinggi) / 100;

// ---------- Logo ----------
const L = 'merek/logo/', mono = (c, lubang) => simbol({ garis: c, kiri: lubang, kanan: c });
const keluar = (nama, s, w) => { tulis(`${nama}.svg`, s); tulis(`${nama}.png`, png(s, w)); };
const mendatar = (ikon, warna) => { const w = 512 + 80 + lebar('NGUBAR', 330); return svg(Math.ceil(w + 20), 512, ikon + kata('NGUBAR', 592, 375, 330, warna)); };
const tegak = (ikon, warna, slogan) => svg(1100, 1010, g(294, 0, 1, ikon) + kata('NGUBAR', (1100 - lebar('NGUBAR', 250)) / 2, 780, 250, warna) + kata('ngumpul bareng', (1100 - lebar('ngumpul bareng', 104)) / 2, 940, 104, slogan));
keluar(L + 'ikon', svg(512, 512, ubin()), 1024);
keluar(L + 'mendatar', mendatar(ubin(), W.tinta), 2000);
keluar(L + 'mendatar-latar-gelap', mendatar(ubin(), W.putih), 2000);
keluar(L + 'tegak', tegak(ubin(), W.tinta, W.hijau), 1600);
keluar(L + 'tegak-latar-gelap', tegak(ubin(), W.putih, W.kuning), 1600);
const pas = (s) => g(-48, -20, 1.19, s);
keluar(L + 'satu-warna-hitam', mendatar(pas(mono(W.tinta, 'none')), W.tinta), 2000);
keluar(L + 'satu-warna-putih', mendatar(pas(mono(W.putih, 'none')), W.putih), 2000);
keluar(L + 'simbol', svg(512, 512, simbol()), 1024);

// ---------- Ikon aplikasi ----------
const penuh = (s = 0.88, n = 512) => svg(n, n, `<rect width="${n}" height="${n}" fill="${W.kuning}"/>` + g(n / 2 - 256 * s * (n / 512), n / 2 - 226 * s * (n / 512), s * (n / 512), simbol()));
// Di ukuran sangat kecil uap dan bayangan hanya jadi noda, jadi dihilangkan dan simbolnya dibesarkan.
const mini = svg(512, 512, `<rect width="512" height="512" rx="112" fill="${W.kuning}"/>` + g(-20.5, -29.8, 1.08, simbol({ uap: false }).replaceAll('stroke-width="20"', 'stroke-width="26"')));
tulis('static/ikon.svg', mini);
for (const [f, s, w] of [['ikon-192', svg(512, 512, ubin()), 192], ['ikon-512', svg(512, 512, ubin()), 512], ['ikon-180', penuh(0.92), 180], ['ikon-maskable', penuh(0.78), 512], ['lencana', svg(512, 512, g(-38.4, -48.3, 1.15, simbol({ garis: '#fff', kiri: 'none', kanan: '#fff', uap: false }).replaceAll('stroke-width="20"', 'stroke-width="30"'))), 96]]) tulis(`static/${f}.png`, png(s, w));
{ // favicon.ico berisi PNG 16, 32, dan 48
	const isi = [16, 32, 48].map((n) => png(mini, n)), kepala = Buffer.alloc(6 + 16 * isi.length); kepala.writeUInt16LE(1, 2); kepala.writeUInt16LE(isi.length, 4); let at = kepala.length;
	isi.forEach((b, i) => { const n = [16, 32, 48][i], o = 6 + 16 * i; kepala[o] = kepala[o + 1] = n; kepala.writeUInt16LE(1, o + 4); kepala.writeUInt16LE(32, o + 6); kepala.writeUInt32LE(b.length, o + 8); kepala.writeUInt32LE(at, o + 12); at += b.length; });
	tulis('static/favicon.ico', Buffer.concat([kepala, ...isi]));
}
tulis('merek/aplikasi/ikon-1024.png', png(penuh(0.86), 1024));
tulis('merek/aplikasi/google-login-120.png', png(penuh(0.92), 120));

// ---------- Unsur sosmed ----------
/** Jalanan seperti di peta aplikasi, sebagai latar. */
const jalan = (w, h, c) => {
	const s = Math.max(w, h) / 1000, r = (d, t) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${t}" stroke-linecap="round"/>`;
	return `<svg x="0" y="0" width="${w}" height="${h}" viewBox="0 0 ${w / s} ${h / s}">${r('M-40 210C180 190 260 330 470 300S760 110 1060 170', 30)}${r('M-40 640C200 600 330 760 560 690S860 560 1060 620', 24)}${r('M230-40C210 220 340 400 300 620S360 900 330 1060', 26)}${r('M760-40C700 160 820 330 740 560S800 860 770 1060', 30)}${[90, 420, 520, 810, 930].map((y, i) => r(`M-40 ${y}L1060 ${y + (i % 2 ? -90 : 70)}`, 8)).join('')}${[80, 450, 590, 900].map((x, i) => r(`M${x}-40L${x + (i % 2 ? 90 : -60)} 1060`, 8)).join('')}</svg>`;
};
const pil = (x, y, t, s = 1, gelap = false) => { const w = ukur(t, 31) + 106; return g(x, y, s, `<path d="M${w / 2} 74v44" ${garis(8)}/><rect x="0" y="8" width="${w}" height="76" rx="38" fill="${W.tinta}"/><rect x="0" y="0" width="${w}" height="74" rx="37" fill="${gelap ? W.tinta : W.putih}" ${garis(5)}/><g transform="translate(22 17) scale(.085)">${simbol({ uap: false, garis: gelap ? W.kuning : W.tinta, kiri: 'none', kanan: gelap ? W.kuning : W.hijau }).replaceAll('stroke-width="20"', 'stroke-width="34"')}</g>${T(78, 48, 31, t, gelap ? W.kuning : W.tinta)}`); };
const kartu = (x, y, w, h, isi = W.putih, r = 44) => `<rect x="${x}" y="${y + 14}" width="${w}" height="${h}" rx="${r}" fill="${W.tinta}"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${isi}" ${garis(6)}/>`;
const latar = (w, h, warna, c) => `<rect width="${w}" height="${h}" fill="${warna}"/>${jalan(w, h, c)}`;
const K2 = '#F6A40F', H2 = '#2A7C61', S = 'merek/sosmed/', S2 = (f, w, h, isi) => tulis(`${S}${f}.png`, png(svg(w, h, isi)));
const lencanaKecil = (x, y, s = 0.16, warna = W.tinta) => g(x, y, s, ubin()) + kata('NGUBAR', x + 512 * s + 18, y + 512 * s * 0.72, 512 * s * 0.62, warna);

// Foto profil selalu dipotong lingkaran, jadi semua isinya berada dalam jari-jari 500 dari tengah.
const profil = (nama, warna, jln, isi) => S2(nama, 1080, 1080, latar(1080, 1080, warna, jln) + isi), diTengah = (s, y, isi) => g(540 - 256 * s, y - 226 * s, s, isi);
profil('profil', W.kuning, K2, diTengah(1.92, 548, simbol()));
profil('profil-hijau', W.hijau, H2, diTengah(1.92, 548, simbol({ kanan: W.kuning }).replaceAll('stroke-width="16"', 'stroke-width="16" stroke="#fff"')));
profil('profil-nama', W.kuning, K2, diTengah(1.42, 430, simbol()) + kata('NGUBAR', (1080 - lebar('NGUBAR', 158)) / 2, 836, 158, W.tinta));
profil('profil-peta', '#F7F4EC', '#E6E1D3', `<ellipse cx="540" cy="962" rx="120" ry="22" fill="${W.tinta}" opacity=".16"/><path d="M540 954C330 752 196 618 196 448a344 344 0 0 1 688 0c0 170-134 304-344 506z" fill="${W.tinta}" transform="translate(0 14)"/><path d="M540 940C330 738 196 604 196 434a344 344 0 0 1 688 0c0 170-134 304-344 506z" fill="${W.kuning}" ${garis(22)}/>` + diTengah(1.18, 438, simbol()));
const sampul = (w, h, s, x, y) => latar(w, h, W.kuning, K2) + g(x, y, s, mendatar(ubin(), W.tinta).replace(/^<svg[^>]*>|<\/svg>$/g, ''));
S2('sampul-facebook', 1640, 624, sampul(1640, 624, 0.42, 408, 150) + T(820, 455, 46, 'Ngopi bareng, mulai dari secangkir kopi.', W.tinta, 'text-anchor="middle"') + pil(120, 90, 'Hari ini 16.00') + pil(1230, 70, 'Besok 10.00', 1, true) + pil(80, 490, 'Besok 14.00', 0.9, true) + pil(1330, 480, 'Sabtu 09.00', 0.9));
S2('sampul-x', 1500, 500, sampul(1500, 500, 0.36, 397, 110) + T(750, 372, 40, 'Ngopi bareng, mulai dari secangkir kopi.', W.tinta, 'text-anchor="middle"') + pil(110, 60, 'Hari ini 16.00', 0.85) + pil(1160, 60, 'Besok 10.00', 0.85, true) + pil(1190, 320, 'Sabtu 09.00', 0.85));
S2('sampul-linkedin', 1128, 191, sampul(1128, 191, 0.2, 330, 44) + T(764, 110, 26, 'Mulai dari secangkir kopi.'));

const pratinjau = latar(1200, 630, W.kuning, K2) + lencanaKecil(80, 70, 0.2) + T(80, 330, 92, 'Ngumpul bareng,') + T(80, 430, 92, 'mulai dari kopi.') + T(80, 528, 36, 'Lihat siapa yang lagi buka ajakan ngopi di dekatmu.') + pil(800, 90, 'Hari ini 16.00', 0.95, true);
tulis('static/og.png', png(svg(1200, 630, pratinjau)));

const post = (f, isi, warna = W.kuning, c = K2) => { S2(`post-${f}`, 1080, 1350, latar(1080, 1350, warna, c) + isi); };
post('perkenalan', lencanaKecil(80, 90, 0.2) + [['Pengin ngopi,', 420], ['tapi nggak ada', 550], ['temannya?', 680]].map(([t, y]) => T(80, y, 128, t)).join('') + kartu(80, 800, 920, 330) + [['Lihat siapa yang lagi buka ajakan', 890], ['ngopi di dekatmu, gabung satu ketuk,', 950], ['ketemu di kafe.', 1010]].map(([t, y]) => T(130, y, 43, t)).join('') + T(130, 1086, 36, 'Gratis dan non-profit.', W.hijau) + pil(610, 1210, 'Hari ini 16.00', 1, true));
const langkah = [['1', 'Buka peta', 'Lihat ajakan ngopi di dekatmu.'], ['2', 'Gabung', 'Satu ketuk. Tanpa follow, tanpa swipe.'], ['3', 'Ketemu di kafe', 'Berkabar lewat chat ajakan.']];
post('cara', lencanaKecil(80, 90, 0.2, W.putih) + T(80, 370, 116, 'Caranya', W.putih) + T(80, 490, 116, 'gampang.', W.kuning) + langkah.map(([n, a, b], i) => kartu(80, 590 + i * 230, 920, 190) + `<circle cx="175" cy="${685 + i * 230}" r="52" fill="${W.kuning}" ${garis(6)}/>` + T(175, 705 + i * 230, 56, n, W.tinta, 'text-anchor="middle"') + T(262, 676 + i * 230, 54, a) + T(262, 730 + i * 230, 34, b, '#4A5850')).join(''), W.hijau, H2);
const aman = ['LinkedIn dicek oleh admin', 'Nomor HP tidak ditampilkan', 'Ketemu di dalam kafe', 'Ditanya: sudah pulang aman?'];
post('aman', lencanaKecil(80, 90, 0.2) + T(80, 370, 112, 'Ketemu orang') + T(80, 486, 112, 'baru, lebih aman.') + aman.map((t, i) => kartu(80, 580 + i * 160, 920, 126, i === 3 ? W.kuning : W.putih, 36) + `<circle cx="150" cy="${643 + i * 160}" r="32" fill="${W.hijau}" ${garis(5)}/><path d="M136 ${643 + i * 160}l10 11 19-22" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>` + T(206, 657 + i * 160, 41, t)).join('') + T(80, 1286, 32, 'Khusus 18 tahun ke atas.'), W.latar, '#E4E8DF');
S2('story-perkenalan', 1080, 1920, latar(1080, 1920, W.kuning, K2) + g(540 - 256 * 0.95, 270, 0.95, ubin()) + ['Ngumpul', 'bareng, mulai', 'dari secangkir', 'kopi.'].map((t, i) => T(540, 960 + i * 138, 134, t, W.tinta, 'text-anchor="middle"')).join('') + pil(56, 190, 'Hari ini 16.00', 0.85) + pil(800, 735, 'Besok 10.00', 0.8, true) + T(540, 1530, 44, 'Gratis dan non-profit', W.tinta, 'text-anchor="middle"'));

const IK = { ajakan: '<path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z"/><circle cx="12" cy="11" r="2"/>', cara: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>', aman: '<path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3z"/><path d="M9 12l2 2 4-4"/>', kafe: '<path d="M5 9h11v5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V9z"/><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8 3v3M12 3v3"/>', tanya: '<path d="M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4M12 17.5h.01"/><circle cx="12" cy="12" r="9"/>' };
Object.entries(IK).forEach(([n, d], i) => S2(`sorotan-${n}`, 1080, 1920, `<rect width="1080" height="1920" fill="${i % 2 ? W.hijau : W.kuning}"/><g transform="translate(300 720) scale(20)" fill="none" stroke="${i % 2 ? '#fff' : W.tinta}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${d}</g>`));

// ---------- Cetak ----------
const lingkar = (r, t, id, bawah) => `<path id="${id}" d="M${500 - r} 500a${r} ${r} 0 0 ${bawah ? 0 : 1} ${2 * r} 0" fill="none"/><text font-family="Plus Jakarta Sans" font-size="72" font-weight="800" fill="${W.tinta}" letter-spacing="6" text-anchor="middle"><textPath href="#${id}" startOffset="50%">${t}</textPath></text>`;
tulis('merek/cetak/stiker-kafe-sahabat.png', png(svg(1000, 1000, `<circle cx="500" cy="500" r="484" fill="${W.kuning}" ${garis(16)}/><circle cx="500" cy="500" r="318" fill="${W.latar}" ${garis(10)}/>` + g(500 - 256 * 0.98, 500 - 226 * 0.98, 0.98, simbol()) + lingkar(376, 'KAFE SAHABAT', 'a', false) + lingkar(428, 'NGOPI BARENG DI SINI', 'b', true)), 2400));

// ---------- Ilustrasi keadaan kosong ----------
const I = (n, isi) => { const s = svg(240, 170, `<g ${garis(4)} fill="none">${isi}</g>`); tulis(`static/ilustrasi/${n}.svg`, s); tulis(`merek/ilustrasi/${n}.svg`, s); };
const cangkir = (x, y, c, kiri = false) => `<g transform="translate(${x} ${y})${kiri ? ' scale(-1 1)' : ''}"><path d="M20-12h6a10 10 0 0 1 0 20h-7"/><path d="M-20-20h40v26a14 14 0 0 1-14 14H-6a14 14 0 0 1-14-14z" fill="${c}"/><path d="M-7-28c-4-4 4-8 0-13M7-28c-4-4 4-8 0-13" stroke-width="3.5"/></g>`;
const alas = '<ellipse cx="120" cy="152" rx="96" ry="9" fill="#13231C" fill-opacity=".1" stroke="none"/>';
I('peta', `${alas}<path d="M34 48l57-18 58 18 57-18v98l-57 18-58-18-57 18z" fill="${W.putih}"/><path d="M91 30v98M149 48v98"/><path d="M36 92c26-16 38 8 55-6M91 74c24-10 34 22 58 6M149 112c22-6 32-22 57-14" stroke="#CDD5CB" stroke-width="7"/><path d="M120 118C98 92 86 78 86 58a34 34 0 0 1 68 0c0 20-12 34-34 60z" fill="${W.kuning}"/><g stroke-width="3.2" transform="translate(119 62) scale(.72)">${cangkir(0, 0, W.putih)}</g>`);
I('ajakan', `${alas}<rect x="56" y="30" width="128" height="114" rx="16" fill="${W.putih}"/><path d="M56 62V46a16 16 0 0 1 16-16h96a16 16 0 0 1 16 16v16z" fill="${W.kuning}"/><path d="M88 20v20M152 20v20"/>${cangkir(97, 112, W.putih, true)}${cangkir(143, 112, W.hijau)}`);
I('chat', `${alas}<path d="M46 26h92a16 16 0 0 1 16 16v36a16 16 0 0 1-16 16H82l-22 20V94H46a16 16 0 0 1-16-16V42a16 16 0 0 1 16-16z" fill="${W.putih}"/><path d="M106 70h88a16 16 0 0 1 16 16v32a16 16 0 0 1-16 16h-10v18l-20-18h-58a16 16 0 0 1-16-16V86a16 16 0 0 1 16-16z" fill="${W.kuning}"/><path d="M54 50h60M54 68h26" stroke="#CDD5CB" stroke-width="7"/><path d="M126 102h.1M150 102h.1M174 102h.1" stroke-width="11"/>`);
I('kabar', `${alas}<path d="M72 116V82a48 48 0 0 1 96 0v34l14 16H58z" fill="${W.kuning}"/><path d="M104 132a16 16 0 0 0 32 0" fill="${W.putih}"/><path d="M120 34V22M48 70c0-14 5-26 14-36M192 70c0-14-5-26-14-36"/>`);

// ---------- Lembar panduan ----------
const warna = [['Kuning kopi', W.kuning], ['Tinta', W.tinta], ['Hijau daun', W.hijau], ['Latar', W.latar], ['Putih', W.putih]];
const isiSvg = (s) => s.replace(/^<svg[^>]*>|<\/svg>$/g, '');
tulis('merek/panduan.png', png(svg(2000, 1500, `<rect width="2000" height="1500" fill="${W.latar}"/>` + kartu(60, 60, 1160, 560) + g(150, 212, 0.5, isiSvg(mendatar(ubin(), W.tinta))) + kartu(1280, 60, 660, 560, W.kuning) + g(1354, 80, 1, simbol())
	+ kartu(60, 690, 560, 300, W.tinta) + g(116, 782, 0.225, isiSvg(mendatar(ubin(), W.putih))) + kartu(670, 690, 550, 300, W.hijau) + g(722, 782, 0.225, isiSvg(mendatar(pas(mono(W.putih, 'none')), W.putih))) + kartu(1280, 690, 660, 300) + [[1330, 0.36], [1545, 0.2], [1675, 0.1], [1750, 0.06], [1805, 0.035]].map(([x, s]) => g(x, 840 - 256 * s, s, s < 0.08 ? isiSvg(mini) : ubin())).join('')
	+ warna.map(([n, c], i) => kartu(60 + i * 384, 1060, 344, 250, c, 36) + T(76 + i * 384, 1376, 34, n) + T(76 + i * 384, 1420, 28, c, '#4A5850')).join('')), 2000));
console.log('Aset merek dibuat.');
