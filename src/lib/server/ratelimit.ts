// Pembatas sederhana di memori: cukup karena aplikasi berjalan sebagai satu proses.
const buckets = new Map<string, { n: number; reset: number }>();
export function allow(key: string, max: number, seconds: number): boolean {
	const now = Date.now(), b = buckets.get(key);
	if (buckets.size > 20000) for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k);
	if (!b || b.reset < now) { buckets.set(key, { n: 1, reset: now + seconds * 1000 }); return true; }
	return ++b.n <= max;
}
