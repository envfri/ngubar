/** Hanya izinkan tujuan di dalam situs sendiri, supaya ?next= tidak bisa dipakai mengarahkan ke situs lain. */
export function aman(s: string | null | undefined): string {
	if (!s || !s.startsWith('/') || s.startsWith('//') || s.includes('\\') || s.length > 300) return '/';
	try { const u = new URL(s, 'http://x'); return u.host === 'x' ? u.pathname + u.search : '/'; } catch { return '/'; }
}
