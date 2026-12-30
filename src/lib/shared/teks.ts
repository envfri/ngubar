// Lebar huruf rata-rata Plus Jakarta Sans tebal, cukup untuk memecah baris.
export const lebar = (s: string, size: number) => [...s].reduce((n, c) => n + (/[ilIj.,'!|:;]/.test(c) ? 0.3 : /[mwMW]/.test(c) ? 0.88 : /[A-Z]/.test(c) ? 0.7 : c === ' ' ? 0.26 : 0.58), 0) * size;
export function baris(s: string, size: number, max: number, lines: number): string[] {
	const out: string[] = [];
	let cur = '';
	for (const w of s.split(/\s+/)) {
		if (lebar(cur ? `${cur} ${w}` : w, size) <= max) { cur = cur ? `${cur} ${w}` : w; continue; }
		if (cur) out.push(cur);
		cur = w;
		while (lebar(cur, size) > max) { let n = cur.length - 1; while (n > 1 && lebar(cur.slice(0, n), size) > max) n--; out.push(cur.slice(0, n)); cur = cur.slice(n); }
	}
	if (cur) out.push(cur);
	if (out.length > lines) {
		out.length = lines;
		let x = out[lines - 1];
		while (x.length > 1 && lebar(x + '…', size) > max) x = x.slice(0, -1);
		out[lines - 1] = x.replace(/[\s.,-]+$/, '') + '…';
	}
	return out;
}
