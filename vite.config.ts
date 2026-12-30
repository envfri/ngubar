import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig, type Plugin } from 'vite';

// Saat `npm run dev`, teruskan sambungan WebSocket /ws ke modul yang sama dengan produksi.
const wsDev: Plugin = {
	name: 'ngubar-ws-dev',
	configureServer(server) {
		server.httpServer?.on('upgrade', (req, socket, head) => {
			if (!req.url?.startsWith('/ws')) return;
			const fn = (globalThis as Record<string, unknown>).__ngubarUpgrade as
				| ((a: unknown, b: unknown, c: unknown) => void)
				| undefined;
			if (fn) fn(req, socket, head);
			else socket.destroy();
		});
	}
};

// `vite build` memuat modul server untuk dianalisis, tanpa menjalankannya. Isi nilai kosong supaya build tidak butuh .env.
if (process.argv.includes('build')) {
	process.env.DATABASE_URL ??= 'postgres://build@localhost/build';
	process.env.ORIGIN ??= 'http://localhost:3000';
	process.env.APP_KEY ??= 'x'.repeat(32);
}

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter(),
			csp: {
				mode: 'nonce',
				directives: {
					'default-src': ['self'],
					'script-src': ['self', 'https://challenges.cloudflare.com'],
					'style-src': ['self', 'unsafe-inline'],
					'img-src': ['self', 'data:', 'blob:', 'https://tiles.openfreemap.org'],
					'font-src': ['self', 'data:'],
					'connect-src': ['self', 'https://tiles.openfreemap.org', 'https://challenges.cloudflare.com'],
					'frame-src': ['self', 'https://challenges.cloudflare.com'],
					'worker-src': ['self', 'blob:'],
					'object-src': ['none'],
					'base-uri': ['self'],
					'form-action': ['self', 'https://accounts.google.com', 'https://www.linkedin.com'],
					'frame-ancestors': ['none']
				}
			}
		}),
		wsDev
	],
	worker: { format: 'es' },
	ssr: { external: ['sharp', '@resvg/resvg-js', 'pg-boss', 'web-push', 'ws', 'postgres'] },
	server: { port: 5173 }
});
