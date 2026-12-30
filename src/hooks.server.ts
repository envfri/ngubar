import { redirect } from '@sveltejs/kit';
import type { Handle, HandleServerError, ServerInit } from '@sveltejs/kit/hooks';
import { COOKIE, readSession } from '#lib/server/auth.ts';
import type { Role } from '#lib/server/db/schema.ts';
import { startJobs } from '#lib/server/jobs.ts';
import { ensureLegal, pendingConsents } from '#lib/server/legal.ts';
import { startWs } from '#lib/server/ws.ts';

const g = globalThis as { __ngubarStarted?: boolean };
export const init: ServerInit = async () => {
	if (g.__ngubarStarted) return;
	g.__ngubarStarted = true;
	await ensureLegal();
	startWs();
	if (process.env.NGUBAR_JOBS !== '0') await startJobs();
};

/** Halaman yang boleh dibuka tanpa masuk. Selain ini, semua butuh akun yang lengkap. */
const PUBLIC = [/^\/masuk$/, /^\/auth\//, /^\/legal\//, /^\/foto\/tempat-/, /^\/a\/[a-z0-9]+$/, /^\/a\/[a-z0-9]+\/kartu$/, /^\/donasi$/, /^\/tentang$/, /^\/berhenti\/[^/]+\/[^/]+$/, /^\/api\/mailketing\/[^/]+$/, /^\/robots\.txt$/, /^\/sitemap\.xml$/, /^\/keluar$/, /^\/sehat$/];
const HALF = [/^\/daftar$/, /^\/persetujuan$/, /^\/sandi$/]; // sudah masuk, belum lengkap

// Menolak aturan baru tidak boleh menghalangi orang mengunduh atau menghapus datanya.
const TANPA_SETUJU = /^\/akun(\/data)?$/;

const AKSES: [RegExp, Role[]][] = [
	[/^\/admin\/(konfigurasi|integrasi|peran|log)/, ['owner']],
	[/^\/admin\/(kategori|notifikasi|konten|donasi)/, ['owner', 'content']],
	[/^\/admin\/(ajakan|pengguna|laporan|linkedin)/, ['owner', 'moderator']],
	[/^\/admin\/tempat/, ['owner', 'moderator', 'content']],
	[/^\/admin(\/(2fa))?$/, ['owner', 'moderator', 'content']]
];

export const handle: Handle = async ({ event, resolve }) => {
	const path = event.url.pathname;
	const s = await readSession(event.cookies.get(COOKIE));
	event.locals.user = s?.user ?? null;
	event.locals.session = s?.session ?? null;
	const u = event.locals.user;
	const api = path.startsWith('/api/') || path.startsWith('/foto/') || event.request.method !== 'GET';
	const go = (to: string) => (api && !event.isDataRequest ? Response.json({ ok: false, message: u ? 'Muat ulang halaman, lalu setujui aturan terbaru.' : 'Silakan masuk dulu.' }, { status: 401 }) : redirect(303, to));

	if (event.route.id && !PUBLIC.some((r) => r.test(path))) {
		if (!u) return go(path === '/' ? '/masuk' : `/masuk?next=${encodeURIComponent(path + event.url.search)}`);
		// Kata sandi sementara harus diganti dulu sebelum membuka apa pun.
		if (s!.gantiSandi && path !== '/sandi') return go('/sandi');
		if (!HALF.some((r) => r.test(path))) {
			if (!u.onboardedAt) return go('/daftar');
			if (!TANPA_SETUJU.test(path) && (await pendingConsents(u.id)).length) return go('/persetujuan');
		}
	}
	if (path === '/admin' || path.startsWith('/admin/')) {
		const rule = AKSES.find(([r]) => r.test(path));
		// Yang tidak berhak mendapat jawaban yang sama dengan halaman yang tidak ada.
		if (!u || !rule || !rule[1].includes(u.role)) return new Response('Tidak ditemukan', { status: 404 });
		const fresh = s?.session.totpAt && Date.now() - s.session.totpAt.getTime() < 12 * 36e5;
		if (path !== '/admin/2fa' && !fresh) return go('/admin/2fa');
	}

	const res = await resolve(event);
	res.headers.set('X-Content-Type-Options', 'nosniff');
	res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
	res.headers.set('Permissions-Policy', 'geolocation=(self), camera=(self), microphone=(), payment=()');
	// Hanya bingkai foto Google yang boleh ditampilkan di dalam halaman, dan hanya oleh situs ini sendiri.
	res.headers.set('X-Frame-Options', event.route.id === '/google/[id]' ? 'SAMEORIGIN' : 'DENY');
	if (u && !res.headers.has('cache-control')) res.headers.set('Cache-Control', 'private, no-store');
	return res;
};

export const handleError: HandleServerError = (input) => {
	if (input.kind === 'unknown') {
		console.error(input.event.request.method, input.event.url.pathname, input.error);
		return { message: 'Ada yang salah di server kami' };
	}
	if (input.kind === 'framework') return { message: 'Halaman tidak ditemukan' };
};
