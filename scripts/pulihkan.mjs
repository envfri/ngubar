// Buka cadangan terenkripsi. Tidak menyentuh database: hasilnya berkas biasa untuk pg_restore atau tar.
// Pakai: node scripts/pulihkan.mjs data/cadangan/db-03.enc /tmp/ngubar.dump
import { createDecipheriv } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { open, rename, rm, stat } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';
import { backupKey } from '../src/lib/server/crypto.ts';
const [src, out] = process.argv.slice(2);
if (!src || !out) { console.error('Pakai: node scripts/pulihkan.mjs <cadangan.enc> <hasil>'); process.exit(1); }
const { size } = await stat(src), h = await open(src), iv = Buffer.alloc(12), tag = Buffer.alloc(16);
await h.read(iv, 0, 12, 0); await h.read(tag, 0, 16, size - 16); await h.close();
const d = createDecipheriv('aes-256-gcm', backupKey(), iv); d.setAuthTag(tag);
try { await pipeline(createReadStream(src, { start: 12, end: size - 17 }), d, createWriteStream(out + '.tmp', { mode: 0o600 })); }
catch { await rm(out + '.tmp', { force: true }); console.error('Cadangan rusak, atau APP_KEY berbeda dari saat dibuat.'); process.exit(1); }
await rename(out + '.tmp', out);
console.log(`Terbuka: ${out}\nUntuk database: pg_restore --clean --if-exists --no-owner --dbname="$DATABASE_URL" ${out}`);
