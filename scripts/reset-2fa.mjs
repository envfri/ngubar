// Bila ponsel autentikator hilang: node scripts/reset-2fa.mjs email@contoh.id
import { sql } from 'drizzle-orm';
import { audit } from '../src/lib/server/audit.ts';
import { db, pg } from '../src/lib/server/db/index.ts';
const email = process.argv[2]?.toLowerCase();
const r = email ? await db.execute(sql`update users set totp_secret = null, totp_last_step = 0 where lower(email) = ${email} and role <> 'user' returning id`) : [];
if (r.length) { await db.execute(sql`update sessions set totp_at = null where user_id = ${r[0].id}`); await audit(null, 'peran.reset-2fa', r[0].id, { dari: 'server' }); console.log('Direset. Pindai kode baru saat membuka /admin.'); }
else { console.error('Tidak ada admin dengan email itu.'); process.exitCode = 1; }
await pg.end();
