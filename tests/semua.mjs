// Menjalankan semua uji ujung ke ujung bersamaan, masing-masing dengan database dan port sendiri.
import { spawn } from 'node:child_process';
const kode = await Promise.all(['tests/e2e.mjs', 'tests/e2e-lanjut.mjs', 'tests/e2e-lokal.mjs', 'tests/e2e-linkedin.mjs'].map((f, i) => new Promise((ok) => {
	let o = ''; const p = spawn('node', [f], { env: { ...process.env, E2E_SLOT: String(i) } });
	for (const s of [p.stdout, p.stderr]) s.on('data', (d) => (o += d));
	p.on('exit', (c) => { console.log(`== ${f}\n${o}`); ok(c ?? 1); });
})));
process.exit(Math.max(...kode));
