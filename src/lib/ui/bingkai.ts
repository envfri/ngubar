import { SIMBOL } from '../shared/merek.ts';
import { stempelKafe, tanpaCabang } from '../shared/stempel.ts';

/** Bingkai foto NGUBAR. Semuanya digambar di perangkat pengguna; foto tidak pernah dikirim ke server. */
export const UKURAN = { story: { label: 'Story', h: 1920 }, feed: { label: 'Post', h: 1350 }, kotak: { label: 'Post kotak', h: 1080 } } as const;
export const GAYA = { kartu: 'Kartu', polaroid: 'Polaroid', penuh: 'Penuh' } as const;
export type Ukuran = keyof typeof UKURAN;
export type Gaya = keyof typeof GAYA;
export type Isi = { tulisan: string; kafe: string; area: string; tanggal: string; singkat: string; situs: string; alamat: string };
/** x dan y dari -1 sampai 1: seberapa jauh foto digeser dari tengah. */
export type Posisi = { x: number; y: number; z: number };
type Kotak = { x: number; y: number; w: number; h: number };
type C = CanvasRenderingContext2D;

export const LEBAR = 1080;
const KUNING = '#ffb020', TINTA = '#13231c', HIJAU = '#1f6f54', KERTAS = '#fffdf6', REDUP = '#4a5850', MERAH = '#b4481e';
const FONT = '"Plus Jakarta Sans Variable", system-ui, sans-serif';
const CANGKIR = ['M5 9h11v5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V9z', 'M16 10h1.5a2.5 2.5 0 0 1 0 5H16', 'M8 3v3M12 3v3'];

/** Tempat foto di dalam bingkai. Pada Story, bagian atas dan bawah dikosongkan karena tertutup tombol aplikasi sosmed. */
export function tempatFoto(g: Gaya, u: Ukuran): Kotak {
	const H = UKURAN[u].h, story = u === 'story';
	if (g === 'penuh') return { x: 0, y: 0, w: LEBAR, h: H };
	if (g === 'kartu') { const y = story ? 270 : 56, bawah = story ? 1330 : H - 300; return { x: 56, y, w: LEBAR - 112, h: bawah - y }; }
	const h = story ? 960 : u === 'feed' ? 860 : 640, w = u === 'kotak' ? 780 : 820;
	return { x: (LEBAR - w) / 2, y: (story ? 300 : u === 'feed' ? 120 : 90) + 36, w, h };
}
/** Seberapa besar foto digambar, dan berapa piksel ia masih bisa digeser ke tiap sisi. */
export function ukur(foto: { width: number; height: number }, k: Kotak, z: number) {
	const s = Math.max(k.w / foto.width, k.h / foto.height) * z, w = foto.width * s, h = foto.height * s;
	return { w, h, mx: (w - k.w) / 2, my: (h - k.h) / 2 };
}

const huruf = (c: C, px: number, tebal = 800) => (c.font = `${tebal} ${px}px ${FONT}`);
/** Kecilkan huruf sampai muat; kalau tetap tidak muat, potong. */
function muat(c: C, s: string, px: number, max: number, min = 30): string {
	while (px > min && (huruf(c, px), c.measureText(s).width > max)) px -= 2;
	huruf(c, px);
	if (c.measureText(s).width <= max) return s;
	while (s.length > 1 && c.measureText(s + '…').width > max) s = s.slice(0, -1);
	return s.trimEnd() + '…';
}
function kotak(c: C, k: Kotak, r: number, isi: string | null, garis: string | null = TINTA, tebal = 6) {
	c.beginPath(); c.roundRect(k.x, k.y, k.w, k.h, r);
	if (isi) { c.fillStyle = isi; c.fill(); }
	if (garis) { c.strokeStyle = garis; c.lineWidth = tebal; c.stroke(); }
}
function cangkir(c: C, x: number, y: number, s: number, warna: string, tebal = 2) {
	c.save(); c.translate(x, y); c.scale(s, s); c.strokeStyle = warna; c.lineWidth = tebal; c.lineCap = c.lineJoin = 'round';
	for (const d of CANGKIR) c.stroke(new Path2D(d));
	c.restore();
}
/** Simbol NGUBAR pada kotak berukuran s. */
function simbol(c: C, x: number, y: number, s: number) {
	c.save(); c.translate(x, y); c.scale(s / 512, s / 512); c.strokeStyle = TINTA; c.lineCap = c.lineJoin = 'round';
	for (const b of SIMBOL) { const p = new Path2D(b.d); if (b.isi) { c.fillStyle = b.isi === 'putih' ? '#fff' : HIJAU; c.fill(p); } c.lineWidth = b.tebal * 1.15; c.stroke(p); }
	c.restore();
}
function gambarFoto(c: C, foto: ImageBitmap | HTMLCanvasElement | null, k: Kotak, r: number, p: Posisi) {
	c.save(); c.beginPath(); c.roundRect(k.x, k.y, k.w, k.h, r); c.clip();
	if (foto) { const m = ukur(foto, k, p.z); c.drawImage(foto, k.x - m.mx + p.x * m.mx, k.y - m.my + p.y * m.my, m.w, m.h); }
	else { c.fillStyle = '#cde3cd'; c.fillRect(k.x, k.y, k.w, k.h); cangkir(c, k.x + k.w / 2 - 294, k.y + k.h / 2 - 252, 24, '#8fb79b', 1.6); }
	c.restore();
}
/** Logo: ubin cangkir dan nama situs. */
function logo(c: C, x: number, y: number, isi: Isi, warna: string, rata: 'kiri' | 'tengah' = 'kiri') {
	huruf(c, 46); const w = 72 + 18 + c.measureText(isi.situs).width; if (rata === 'tengah') x -= w / 2;
	kotak(c, { x, y, w: 72, h: 72 }, 20, KUNING, TINTA, 5); simbol(c, x, y + 4, 72);
	c.fillStyle = warna; c.textAlign = 'left'; c.fillText(isi.situs, x + 90, y + 53);
}

export function gambar(c: C, foto: ImageBitmap | HTMLCanvasElement | null, g: Gaya, u: Ukuran, isi: Isi, p: Posisi) {
	const H = UKURAN[u].h, k = tempatFoto(g, u), story = u === 'story', nama = tanpaCabang(isi.kafe), judul = nama || isi.tulisan, kecil = [isi.area, isi.tanggal].filter(Boolean).join(' · ');
	c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, LEBAR, H); c.textBaseline = 'alphabetic'; c.textAlign = 'left';
	const alamat = (y: number, warna: string) => { c.fillStyle = warna; huruf(c, 30); c.textAlign = 'center'; c.fillText(isi.alamat, LEBAR / 2, y); c.textAlign = 'left'; };

	if (g === 'kartu') {
		c.fillStyle = KUNING; c.fillRect(0, 0, LEBAR, H);
		if (story) logo(c, LEBAR / 2, 164, isi, TINTA, 'tengah');
		gambarFoto(c, foto, k, 52, p); kotak(c, k, 52, null);
		const y = k.y + k.h + 28, kartu = { x: 56, y, w: LEBAR - 112, h: 216 };
		kotak(c, { ...kartu, y: y + 14 }, 44, TINTA); kotak(c, kartu, 44, '#fff');
		const max = kartu.w - 96 - (story ? 0 : 130);
		if (nama) { c.fillStyle = HIJAU; const s = muat(c, isi.tulisan, 32, max, 24); c.fillText(s, 104, y + 62); }
		c.fillStyle = TINTA; c.fillText(muat(c, judul, 64, max, 46), 104, y + (nama ? 130 : 100));
		c.fillStyle = REDUP; c.fillText(muat(c, kecil, 32, max, 24), 104, y + (nama ? 180 : 158));
		if (story) alamat(1670, TINTA);
		else { kotak(c, { x: 878, y: y + 48, w: 100, h: 100 }, 28, KUNING, TINTA, 5); simbol(c, 878, y + 53, 100); c.fillStyle = TINTA; c.textAlign = 'center'; c.fillText(muat(c, isi.situs, 25, 130, 14), 928, y + 186); c.textAlign = 'left'; }
	} else if (g === 'polaroid') {
		c.fillStyle = HIJAU; c.fillRect(0, 0, LEBAR, H); c.fillStyle = '#ffffff12';
		for (const [x, y, r] of [[90, H * 0.12, 210], [1010, H * 0.36, 260], [60, H * 0.86, 280], [960, H * 0.97, 190]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
		if (story) logo(c, LEBAR / 2, 170, isi, '#fff', 'tengah');
		const kertas = { x: k.x - 36, y: k.y - 36, w: k.w + 72, h: k.h + 36 + 200 }, cx = LEBAR / 2, cy = kertas.y + kertas.h / 2;
		c.save(); c.translate(cx, cy); c.rotate(-0.035); c.translate(-cx, -cy);
		kotak(c, { ...kertas, y: kertas.y + 16 }, 14, TINTA); kotak(c, kertas, 14, KERTAS);
		gambarFoto(c, foto, k, 6, p); kotak(c, k, 6, null, TINTA, 4);
		const y = k.y + k.h, max = k.w - 250;
		c.fillStyle = TINTA; c.fillText(muat(c, judul, 58, max, 42), k.x + 6, y + 88); c.fillStyle = REDUP; c.fillText(muat(c, nama ? `${isi.tulisan} · ${isi.tanggal}` : isi.tanggal, 30, max, 22), k.x + 6, y + 140);
		// Stempel menindih sudut foto, seperti di paspor kafe.
		c.translate(k.x + k.w - 98, y + 34); c.rotate(0.2); c.beginPath(); c.arc(0, 0, 136, 0, 7); c.fillStyle = KERTAS; c.fill(); c.strokeStyle = MERAH; c.lineWidth = 7; c.stroke();
		c.beginPath(); c.arc(0, 0, 118, 0, 7); c.setLineDash([10, 7]); c.lineWidth = 3; c.stroke(); c.setLineDash([]);
		cangkir(c, -33, -98, 3, MERAH); c.fillStyle = MERAH; c.textAlign = 'center';
		const baris = stempelKafe(nama || isi.situs); huruf(c, 25); baris.forEach((b, i) => c.fillText(b, 0, (baris.length > 1 ? 4 : 16) + i * 28)); huruf(c, 21, 700); c.fillText(isi.singkat, 0, 70);
		c.restore(); c.textAlign = 'left';
		alamat(story ? 1660 : H - 34, '#fff');
	} else {
		gambarFoto(c, foto, k, 0, p);
		const kaki = story ? 330 : 84, a = c.createLinearGradient(0, H - kaki - 420, 0, H); a.addColorStop(0, '#13231c00'); a.addColorStop(0.55, '#13231cd9'); a.addColorStop(1, '#13231c'); c.fillStyle = a; c.fillRect(0, H - kaki - 420, LEBAR, kaki + 420);
		const t = story ? 210 : 74; huruf(c, 46); kotak(c, { x: 56, y: t - 18, w: 72 + 18 + c.measureText(isi.situs).width + 48, h: 108 }, 36, '#fff', TINTA, 5); logo(c, 76, t, isi, TINTA);
		const y = H - kaki; if (nama) { c.fillStyle = KUNING; c.fillText(muat(c, isi.tulisan, 38, 960, 26), 60, y - 142); }
		c.fillStyle = '#fff'; c.fillText(muat(c, judul, 78, 960, 54), 60, y - 60); c.fillText(muat(c, kecil, 34, 660, 24), 60, y);
		c.fillStyle = KUNING; huruf(c, 30); c.textAlign = 'right'; c.fillText(isi.alamat, 1020, y); c.textAlign = 'left';
	}
}

/** Baca foto dari galeri: putar sesuai kamera, dan kecilkan supaya HP tidak kehabisan memori. */
export async function bacaFoto(f: Blob): Promise<HTMLCanvasElement> {
	const b = await createImageBitmap(f, { imageOrientation: 'from-image' }), s = Math.min(1, 2400 / Math.max(b.width, b.height)), c = document.createElement('canvas');
	c.width = Math.max(1, Math.round(b.width * s)); c.height = Math.max(1, Math.round(b.height * s)); c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height); b.close();
	return c;
}
export const siapkanHuruf = () => Promise.all([800, 700].map((w) => document.fonts.load(`${w} 40px "Plus Jakarta Sans Variable"`)));
