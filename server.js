// Pintu masuk produksi: server SvelteKit ditambah sambungan WebSocket di alamat /ws.
import { server } from './build/index.js';
server.on('upgrade', (req, socket, head) => {
	const f = globalThis.__ngubarUpgrade;
	if (f && req.url?.startsWith('/ws')) f(req, socket, head);
	else socket.destroy();
});
// WebSocket tidak ikut tertutup oleh penghentian HTTP biasa.
process.on('sveltekit:shutdown', () => process.exit(0));
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => setTimeout(() => process.exit(0), 5000).unref());
