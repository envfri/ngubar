// Buat akun lokal atau setel ulang kata sandinya, dari terminal server:
//   node scripts/buat-akun.mjs email@contoh.id ["Nama Lengkap"] [--bila-belum]
// Email yang sama dengan OWNER_EMAIL menjadi pemilik.
import { audit } from '../src/lib/server/audit.ts';
import { getConfig, saveConfig } from '../src/lib/server/config.ts';
import { db, pg, t } from '../src/lib/server/db/index.ts';
import { env } from '../src/lib/server/env.ts';
import { buatLokal } from '../src/lib/server/local.ts';
import { eq } from 'drizzle-orm';
const [email, nama] = process.argv.slice(2).filter((x) => !x.startsWith('--')).map((x) => x.trim()), kecil = email?.toLowerCase();
try {
	if (!kecil || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(kecil)) throw new Error('Tulis emailnya: node scripts/buat-akun.mjs email@contoh.id');
	if (process.argv.includes('--bila-belum') && (await db.select({ id: t.users.id }).from(t.users).where(eq(t.users.role, 'owner'))).length) console.log('Pemilik sudah ada, kata sandinya tidak diubah.');
	else {
		const r = await buatLokal(kecil, nama ?? '', true);
		if (!r.ok) throw new Error(r.message);
		const c = structuredClone(await getConfig());
		if (!c.account.localLogin) { c.account.localLogin = true; await saveConfig(c, 'Login lokal dinyalakan dari server', null); }
		await audit(null, r.baru ? 'akun.lokal-dibuat' : 'akun.lokal-disetel-ulang', r.id, { dari: 'server' });
		console.log(`\n  Masuk di : ${env.origin}/masuk\n  Email    : ${kecil}\n  Sandi    : ${r.sandi}\n\n  Kata sandi ini hanya untuk masuk pertama kali dan tidak ditampilkan lagi.`);
	}
} catch (e) { console.error(e.message); process.exitCode = 1; }
await pg.end();
