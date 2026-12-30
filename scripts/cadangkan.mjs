// Cadangkan database, foto profil, dan foto kafe, terenkripsi dengan kunci turunan APP_KEY.
// 14 berkas bergilir di DATA_DIR/cadangan, dan disalin ke R2 bila sudah terhubung.
import { spawn } from 'node:child_process';
import { createCipheriv, randomBytes } from 'node:crypto';
import { createWriteStream, existsSync } from 'node:fs';
import { mkdir, readFile, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { audit } from '../src/lib/server/audit.ts';
import { backupKey } from '../src/lib/server/crypto.ts';
import { pg } from '../src/lib/server/db/index.ts';
import { env } from '../src/lib/server/env.ts';
import { r2Raw } from '../src/lib/server/storage.ts';

const dir = join(env.dataDir, 'cadangan'), slot = String(Math.floor(Date.now() / 864e5) % 14).padStart(2, '0');
await mkdir(dir, { recursive: true, mode: 0o700 });
async function simpan(nama, cmd, args) {
	const file = join(dir, `${nama}-${slot}.enc`), iv = randomBytes(12), c = createCipheriv('aes-256-gcm', backupKey(), iv), out = createWriteStream(file + '.tmp', { mode: 0o600 });
	out.write(iv);
	const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'inherit'] }), keluar = new Promise((ok) => p.on('close', ok));
	await pipeline(p.stdout, c, out, { end: false });
	await new Promise((ok, no) => out.end(c.getAuthTag(), (e) => (e ? no(e) : ok()))); // tag 16 byte di akhir
	if (await keluar) { await rm(file + '.tmp'); throw new Error(`${cmd} gagal`); }
	await rename(file + '.tmp', file);
	return file;
}
try {
	const files = [await simpan('db', 'pg_dump', ['--format=custom', '--no-owner', '--exclude-schema=pgboss', '--exclude-table-data=spatial_ref_sys', `--dbname=${env.databaseUrl}`])];
	for (const d of ['avatar', 'tempat']) if (existsSync(join(env.dataDir, 'berkas', d))) files.push(await simpan(d, 'tar', ['-C', env.dataDir, '-cf', '-', `berkas/${d}`]));
	const r2 = await r2Raw();
	if (r2) for (const f of files) await r2('PUT', `cadangan/${f.split('/').pop()}`, await readFile(f));
	await audit(null, 'cadangan.selesai', '', { r2: !!r2, berkas: files.map((f) => f.split('/').pop()) });
	console.log(`Cadangan selesai: ${files.join(', ')}${r2 ? ' (tersalin ke R2)' : ''}`);
} catch (e) { console.error('Cadangan gagal:', e.message); process.exitCode = 1; } finally { await pg.end(); }
