// Pencocokan nama antar akun. Membuktikan dua akun memakai nama yang konsisten,
// BUKAN identitas resmi.
const GELAR = new Set([
	'dr', 'drs', 'dra', 'ir', 'prof', 'h', 'hj', 'kh', 'st', 'mt', 'se', 'mm', 'mba', 'sh', 'mh', 'mkn', 'skom', 'mkom', 'spd', 'mpd',
	'ssi', 'msi', 'sikom', 'mikom', 'sip', 'sos', 'ssos', 'psi', 'spsi', 'mpsi', 'phd', 'msc', 'bsc', 'ba', 'ma', 'amd', 'sds', 'ssn',
	'msn', 'sak', 'mak', 'cpa', 'ca', 'cfa', 'pmp', 'sked', 'skm', 'mkes', 'sst', 'mr', 'mrs', 'ms', 'bapak', 'ibu'
]);
// Ejaan yang lazim bertukar pada nama Indonesia
const VARIAN: Record<string, string> = {
	muhammad: 'm', mohammad: 'm', muhamad: 'm', mohamad: 'm', mohammed: 'm', muh: 'm', moh: 'm', mochammad: 'm', mochamad: 'm', moch: 'm',
	achmad: 'ahmad', akhmad: 'ahmad'
};

export function namaToken(s: string): string[] {
	return s
		.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.split(',')[0] // gelar di belakang koma
		.replace(/\([^)]*\)/g, ' ')
		.replace(/\b([a-z]{1,3})\.(?=[a-z]{1,4}\b)/g, '$1') // "S.Kom" -> "skom"
		.replace(/[^a-z\s]/g, ' ')
		.split(/\s+/)
		.filter((t) => t && !GELAR.has(t))
		.map((t) => VARIAN[t] ?? t);
}

/**
 * Cocok bila setiap kata pada nama yang lebih pendek punya pasangan di nama lain
 * (sama persis, atau inisial), dan minimal satu kata penuh sama persis.
 */
export function namaCocok(a: string, b: string): boolean {
	const x = namaToken(a), y = namaToken(b);
	if (!x.length || !y.length) return false;
	const [short, long] = x.length <= y.length ? [x, [...y]] : [y, [...x]];
	let full = 0;
	const sisa: string[] = [];
	for (const t of short) {
		const i = long.indexOf(t);
		if (i >= 0) { long.splice(i, 1); if (t.length > 1) full++; }
		else sisa.push(t);
	}
	for (const t of sisa) {
		const i = long.findIndex((u) => (t.length === 1 || u.length === 1) && t[0] === u[0]);
		if (i < 0) return false;
		long.splice(i, 1);
	}
	// Satu kata yang cocok dengan nama panjang ("Sari" vs "Sari Anindya") terlalu lemah.
	if (short.length === 1 && long.length > 0) return false;
	return full >= 1;
}

export function semuaCocok(names: string[]): boolean {
	return names.every((n, i) => names.slice(i + 1).every((m) => namaCocok(n, m)));
}

/** "Raka Surya Pratama" -> "Raka P." */
export function namaPublik(full: string): string {
	const p = full.trim().split(/\s+/).filter(Boolean);
	if (!p.length) return 'Pengguna';
	const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
	return p.length === 1 ? cap(p[0]) : `${cap(p[0])} ${p[p.length - 1].charAt(0).toUpperCase()}.`;
}
export function inisial(full: string): string {
	const p = full.trim().split(/\s+/).filter(Boolean);
	return ((p[0]?.[0] ?? '?') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
}

/** Rapikan dan periksa nama yang diketik pengguna. */
export function namaSah(s: string): string | null {
	const v = s.trim().replace(/\s+/g, ' ');
	return v.length >= 3 && v.length <= 80 && /\p{L}/u.test(v) && !/\d|[<>@/]/.test(v) ? v : null;
}
