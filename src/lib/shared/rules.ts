import type { Config } from './config.ts';
import { periksaPesan } from './filter.ts';
import { jamZona, tglZona, type Zona } from './time.ts';

export const TAGS = {
	santai: 'Ngobrol santai', wfc: 'WFC bareng', buku: 'Bahas buku & film', bahasa: 'Latihan bahasa', karier: 'Tukar cerita kerja', main: 'Main board game'
} as const;
/** Perkenalan singkat di profil ("Siapa kamu?"). */
export const MIN_BIO = 10, MAKS_BIO = 160;
export const rapikanBio = (s: string) => s.replace(/\s+/g, ' ').trim().slice(0, MAKS_BIO);
/** Alasan perkenalan ditolak, atau null bila boleh. */
export const cekBio = (s: string) => s.length < MIN_BIO ? `Ceritakan sedikit tentang dirimu, minimal ${MIN_BIO} karakter.` : periksaPesan(s).length ? 'Jangan tulis nomor HP, tautan, akun medsos, atau penawaran.' : null;
export type Tag = keyof typeof TAGS;
export const AUDIENCE = { bebas: 'Bebas', cewek: 'Khusus cewek', cowok: 'Khusus cowok' } as const;
export type Aud = keyof typeof AUDIENCE;
/** Gender host ditampilkan ke calon peserta. Yang memilih tidak menyebut juga terlihat begitu. */
export const genderHost = (g: string | null) => (g === 'cewek' ? 'Cewek' : g === 'cowok' ? 'Cowok' : 'Gender tidak disebut');

export const LAPORAN: Record<string, { label: string; severe: boolean }> = {
	jualan: { label: 'Jualan atau merekrut', severe: false },
	modus: { label: 'Modus atau menggoda', severe: false },
	palsu: { label: 'Profil palsu', severe: false },
	kasar: { label: 'Kasar atau menghina', severe: false },
	uang: { label: 'Meminta uang', severe: true },
	pelecehan: { label: 'Pelecehan atau ancaman', severe: true },
	lain: { label: 'Lainnya', severe: false }
};

/** Topik pemantik untuk ruang chat, supaya tidak canggung. */
export const TOPIK = [
	'Pesanan kopi andalan kamu apa, dan kenapa?',
	'Kafe yang paling sering kamu datangi tahun ini?',
	'Lagi nonton atau baca apa sekarang?',
	'Kalau besok libur mendadak, kamu ke mana?',
	'Hal kecil yang bikin minggu ini lumayan?',
	'Keahlian yang pengin kamu pelajari tahun ini?',
	'Makanan yang menurut kamu terlalu dipuji?',
	'Cerita di balik pekerjaan kamu sekarang?'
];

export type DraftAjakan = {
	startsAt: Date | null; endsAt: Date | null; audience: string; guests: number; description: string; tag: string;
	/** Zona waktu kafenya; bawaannya WIB. */
	zona?: Zona;
};
export type Limits = Pick<Config['invite'], 'maxGuests' | 'maxHours' | 'minMinutes' | 'earliest' | 'latest' | 'maxDaysAhead' | 'sameGenderOnly'>;

/** Aturan kategori mempersempit aturan umum, tidak pernah melonggarkannya. */
export function limitsFor(c: Config['invite'], k?: { maxGuests: number | null; maxHours: number | null; earliest: string | null; latest: string | null } | null): Limits {
	return {
		...c,
		maxGuests: k?.maxGuests ? Math.min(k.maxGuests, c.maxGuests) : c.maxGuests,
		maxHours: k?.maxHours ? Math.min(k.maxHours, c.maxHours) : c.maxHours,
		earliest: k?.earliest && k.earliest > c.earliest ? k.earliest : c.earliest,
		latest: k?.latest && k.latest < c.latest ? k.latest : c.latest
	};
}

export function cekAjakan(d: DraftAjakan, l: Limits, hostGender: string | null, now = new Date()): Record<string, string> {
	const e: Record<string, string> = {}, z = d.zona ?? 'WIB';
	if (!d.startsAt) e.time = 'Isi tanggal dan jam mulai.';
	else if (!d.endsAt) e.time = 'Isi jam selesai.';
	else {
		const dur = (d.endsAt.getTime() - d.startsAt.getTime()) / 6e4;
		if (d.startsAt.getTime() < now.getTime() - 10 * 6e4) e.time = 'Jam mulai sudah lewat.';
		else if (d.startsAt.getTime() > now.getTime() + l.maxDaysAhead * 864e5) e.time = `Paling jauh ${l.maxDaysAhead} hari ke depan.`;
		else if (dur <= 0 || tglZona(d.startsAt, z) !== tglZona(d.endsAt, z)) e.time = 'Jam selesai harus setelah jam mulai, di hari yang sama.';
		else if (dur < l.minMinutes) e.time = `Durasi paling pendek ${l.minMinutes} menit.`;
		else if (dur > l.maxHours * 60) e.time = `Durasi paling lama ${l.maxHours} jam.`;
		else if (jamZona(d.startsAt, z) < l.earliest || jamZona(d.endsAt, z) > l.latest)
			e.time = `Ajakan hanya boleh antara ${l.earliest.replace(':', '.')} dan ${l.latest.replace(':', '.')} ${z}.`;
	}
	if (!Object.hasOwn(AUDIENCE, d.audience)) e.audience = 'Pilih terbuka untuk siapa.';
	else if (d.audience !== 'bebas' && l.sameGenderOnly && d.audience !== hostGender)
		e.audience = 'Ajakan khusus cewek hanya bisa dibuat cewek, begitu juga sebaliknya.';
	if (!Number.isInteger(d.guests) || d.guests < 1 || d.guests > l.maxGuests) e.guests = `Jumlah tamu 1 sampai ${l.maxGuests}.`;
	if (d.description.length > 140) e.description = 'Maksimal 140 karakter.';
	else if (periksaPesan(d.description).length) e.description = 'Jangan tulis nomor HP, tautan, akun medsos, atau penawaran.';
	if (!Object.hasOwn(TAGS, d.tag)) e.tag = 'Pilih mau ngapain.';
	return e;
}

export function jarakKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
	const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
	const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
	return 12742 * Math.asin(Math.sqrt(h));
}
/** "Tebet, Jakarta Selatan". Kafe tanpa data kecamatan memakai nama kotanya, jadi cukup ditulis sekali. */
export const teksTempat = (...x: (string | null | undefined)[]) => x.filter((v, i) => v && x.indexOf(v) === i).join(', ');
const inti = (s: string) => s.toLowerCase().replace(/^(kota|kab(upaten|\.)?|kec(amatan|\.)?|kel(urahan|\.)?|daerah khusus( ibukota)?|dki)\s+/, '').replace(/\s+(city|regency|kota)$/, '').trim();
const WILAYAH = new Set(['indonesia', 'jakarta', 'south jakarta', 'north jakarta', 'east jakarta', 'west jakarta', 'central jakarta', 'jawa barat', 'west java', 'jawa tengah', 'central java', 'jawa timur', 'east java', 'banten', 'bali', 'daerah istimewa yogyakarta', 'di yogyakarta', 'd.i. yogyakarta', 'sumatera utara', 'north sumatra', 'sumatera barat', 'sumatera selatan', 'sulawesi selatan', 'south sulawesi', 'riau', 'kepulauan riau', 'lampung', 'aceh', 'kalimantan timur', 'kalimantan selatan', 'kalimantan barat']);
/** "Jl. X No. 1, Tebet, Jakarta Selatan": tanpa RT/RW, kode pos, provinsi, dan nama wilayah yang tertulis dua kali. */
export function alamatRingkas(p: { address: string; area: string; city: string }): string {
	const buang = new Set([inti(p.area), inti(p.city)]), jalan = p.address.replace(/\bRT\.?\s*\d+\s*[/,]?\s*RW\.?\s*\d+\b\.?/gi, '').replace(/\b\d{5}\b/g, '').split(',').map((x) => x.replace(/\s+/g, ' ').trim()).filter((x) => x && !buang.has(inti(x)) && !WILAYAH.has(inti(x)));
	return teksTempat(...jalan, p.area, p.city);
}
export const teksJarak = (km: number) => (km < 1 ? `${Math.max(50, Math.round(km * 20) * 50)} m` : `${km.toFixed(1).replace('.', ',')} km`);

export function normalNomor(s: string): string | null {
	let n = s.replace(/[\s().-]/g, '');
	if (n.startsWith('00')) n = '+' + n.slice(2);
	if (n.startsWith('0')) n = '+62' + n.slice(1);
	else if (n.startsWith('62')) n = '+' + n;
	else if (n.startsWith('8')) n = '+62' + n;
	if (n.startsWith('+62')) return /^\+628\d{7,11}$/.test(n) ? n : null;
	return /^\+[1-9]\d{7,14}$/.test(n) ? n : null;
}
