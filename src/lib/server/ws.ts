import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type WebSocket } from 'ws';
import { COOKIE, readSession } from './auth.ts';
import { env } from './env.ts';

type Client = WebSocket & { userId: string; alive: boolean };
type G = { __ngubarWs?: { wss: WebSocketServer; users: Map<string, Set<Client>> }; __ngubarUpgrade?: unknown };
const g = globalThis as G;
const hub = (g.__ngubarWs ??= { wss: new WebSocketServer({ noServer: true, maxPayload: 1024 }), users: new Map() });

function cookie(req: IncomingMessage, name: string): string | undefined {
	for (const p of (req.headers.cookie ?? '').split(';')) {
		const i = p.indexOf('=');
		if (p.slice(0, i).trim() === name) return decodeURIComponent(p.slice(i + 1).trim());
	}
}

async function upgrade(req: IncomingMessage, socket: Duplex, head: Buffer) {
	const refuse = (s: string) => { socket.write(`HTTP/1.1 ${s}\r\nConnection: close\r\n\r\n`); socket.destroy(); };
	try {
		// Cegah situs lain membuka WebSocket dengan cookie pengguna.
		if (req.headers.origin !== env.origin) return refuse('403 Forbidden');
		const s = await readSession(cookie(req, COOKIE));
		if (!s) return refuse('401 Unauthorized');
		if ((hub.users.get(s.user.id)?.size ?? 0) >= 10) return refuse('429 Too Many Requests');
		hub.wss.handleUpgrade(req, socket, head, (ws) => {
			const c = ws as Client;
			c.userId = s.user.id; c.alive = true;
			if (!hub.users.has(c.userId)) hub.users.set(c.userId, new Set());
			hub.users.get(c.userId)!.add(c);
			c.on('pong', () => { c.alive = true; });
			c.on('error', () => c.terminate());
			c.on('close', () => {
				const set = hub.users.get(c.userId);
				set?.delete(c);
				if (!set?.size) hub.users.delete(c.userId);
			});
		});
	} catch (e) {
		console.error('WebSocket:', e);
		refuse('500 Internal Server Error');
	}
}

export function startWs() {
	g.__ngubarUpgrade = upgrade;
	setInterval(() => {
		for (const set of hub.users.values()) for (const c of set) {
			if (!c.alive) { c.terminate(); continue; }
			c.alive = false; c.ping();
		}
	}, 30000).unref();
}
/** Kirim ke semua perangkat pengguna yang sedang terbuka. WebSocket hanya dipakai satu arah, dari server ke browser. */
export function emit(userIds: Iterable<string>, event: { type: string; [k: string]: unknown }) {
	const s = JSON.stringify(event);
	for (const id of new Set(userIds)) for (const c of hub.users.get(id) ?? []) if (c.readyState === 1) c.send(s);
}
export const isOnline = (userId: string) => hub.users.has(userId);
export function disconnect(userId: string) { for (const c of hub.users.get(userId) ?? []) c.close(4001); }
