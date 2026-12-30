// Sambungan langsung ke server. Satu arah: server mengabari, browser mengirim lewat HTTP biasa.
export type LiveEvent = { type: string; [k: string]: any };
const subs = new Set<(e: LiveEvent) => void>();
let ws: WebSocket | null = null, wait = 1000, timer: ReturnType<typeof setTimeout> | undefined, wanted = false;
export const live = $state({ up: false });

function open() {
	if (!wanted || ws) return;
	ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
	ws.onopen = () => { live.up = true; if (wait > 1000) for (const f of subs) f({ type: 'sambung-lagi' }); wait = 1000; };
	ws.onmessage = (m) => { try { const e = JSON.parse(m.data); for (const f of subs) f(e); } catch { /* abaikan */ } };
	ws.onclose = () => { ws = null; live.up = false; if (wanted) { clearTimeout(timer); timer = setTimeout(open, wait + Math.random() * 500); wait = Math.min(wait * 2, 30000); } };
}
export function startLive() {
	wanted = true; open();
	const vis = () => { if (document.visibilityState === 'visible' && !ws) { clearTimeout(timer); open(); } };
	document.addEventListener('visibilitychange', vis);
	return () => { wanted = false; clearTimeout(timer); document.removeEventListener('visibilitychange', vis); ws?.close(); };
}
export function onLive(f: (e: LiveEvent) => void) { subs.add(f); return () => { subs.delete(f); }; }
