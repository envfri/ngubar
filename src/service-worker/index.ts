import { self } from '$app/service-worker';
import { immutable } from '$app/manifest';

// Aset hasil build bernama unik, jadi aman disimpan selamanya. Halaman dan data selalu dari jaringan:
// isinya pribadi dan cepat berubah.
const ASET = immutable.map((f) => (f.path.startsWith('/') ? f.path : '/' + f.path)).filter((p) => !p.includes('maplibre'));
const versi = ASET.reduce((n, p) => { for (const c of p) n = (Math.imul(n, 31) + c.charCodeAt(0)) | 0; return n; }, 7) >>> 0;
const CACHE = `ngubar-${versi}`;

self.addEventListener('install', (e) => {
	e.waitUntil(caches.open(CACHE).then((c) => c.addAll([...ASET, '/offline.html', '/ikon-192.png'])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
	e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
	const u = new URL(e.request.url);
	if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;
	if (ASET.includes(u.pathname)) e.respondWith(caches.match(e.request).then((r) => r ?? fetch(e.request)));
	else if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(async () => (await caches.match('/offline.html')) ?? Response.error()));
});
self.addEventListener('push', (e) => {
	let d = { title: 'NGUBAR', body: 'Ada kabar baru.', url: '/', tag: 'ngubar' };
	try { d = { ...d, ...e.data?.json() }; } catch { /* pakai bawaan */ }
	e.waitUntil((async () => {
		const buka = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
		// Tidak perlu notifikasi bila ruang chatnya sedang terbuka di layar.
		if (buka.some((c) => c.visibilityState === 'visible' && new URL(c.url).pathname === d.url)) return;
		await self.registration.showNotification(d.title, { body: d.body, tag: d.tag, icon: '/ikon-192.png', badge: '/lencana.png', data: { url: d.url } });
	})());
});
self.addEventListener('notificationclick', (e) => {
	e.notification.close();
	const url = new URL(e.notification.data?.url ?? '/', self.location.origin).href;
	e.waitUntil((async () => {
		for (const c of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) {
			try { await c.navigate(url); await c.focus(); return; } catch { /* coba jendela lain */ }
		}
		await self.clients.openWindow(url);
	})());
});
