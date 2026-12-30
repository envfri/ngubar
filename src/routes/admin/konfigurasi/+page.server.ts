import { fail } from '@sveltejs/kit';
import { desc, eq } from 'drizzle-orm';
import { audit } from '#lib/server/audit.ts';
import { getConfig, getConfigVersion, saveConfig } from '#lib/server/config.ts';
import { bolehMatikanLokal } from '#lib/server/local.ts';
import { db, t } from '#lib/server/db/index.ts';
import { r2Ready } from '#lib/server/storage.ts';
import { configSchema, type Config } from '#lib/shared/config.ts';
import type { Actions, PageServerLoad } from './$types';
export const load: PageServerLoad = async () => {
	const { data, version } = await getConfigVersion();
	const v = await db.select({ id: t.configVersions.id, note: t.configVersions.note, at: t.configVersions.createdAt, by: t.users.fullName }).from(t.configVersions).leftJoin(t.users, eq(t.users.id, t.configVersions.byId)).orderBy(desc(t.configVersions.id)).limit(15);
	return { c: data, version, riwayat: v, r2: await r2Ready() };
};
/** Isian bernama "bagian.kunci". Kotak centang yang kosong berarti mati, jadi jenisnya diambil dari konfigurasi sekarang. */
function susun(f: FormData, cur: Config): unknown {
	const out: Record<string, Record<string, unknown>> = structuredClone(cur) as never;
	for (const [s, o] of Object.entries(cur)) for (const [k, v] of Object.entries(o)) {
		const n = `${s}.${k}`;
		if (typeof v === 'boolean') { if (f.has(`${n}.ada`)) out[s][k] = f.get(n) === 'on'; }
		else if (n === 'map.cities') { const nm = f.getAll('kota.name'); if (nm.length) out.map.cities = nm.map((name, i) => ({ name, lat: String(f.getAll('kota.lat')[i]).replace(',', '.'), lng: String(f.getAll('kota.lng')[i]).replace(',', '.'), radiusKm: f.getAll('kota.radiusKm')[i] })).filter((x) => String(x.name).trim()); }
		else if (f.has(n)) out[s][k] = String(f.get(n));
	}
	return out;
}
const beda = (a: Config, b: Config) => Object.entries(b).flatMap(([s, o]) => Object.entries(o).filter(([k, v]) => JSON.stringify((a as never as Record<string, Record<string, unknown>>)[s][k]) !== JSON.stringify(v)).map(([k]) => `${s}.${k}`));
const TERKUNCI = 'Hubungkan dulu akunmu ke Google atau LinkedIn di halaman Akun. Kalau login lokal dimatikan sekarang, kamu tidak bisa masuk lagi.';
export const actions: Actions = {
	simpan: async ({ request, locals }) => {
		const f = await request.formData(), { data: cur, version } = await getConfigVersion();
		if (Number(f.get('versi')) !== version) return fail(409, { message: 'Konfigurasi baru saja diubah admin lain. Muat ulang halaman, lalu ulangi perubahanmu.' });
		const r = configSchema.safeParse(susun(f, cur));
		if (!r.success) return fail(400, { message: r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join(' · ') });
		if (r.data.storage.driver === 'r2' && !(await r2Ready())) return fail(400, { message: 'Hubungkan dan uji R2 di halaman Integrasi dulu.' });
		if (!r.data.account.localLogin && !(await bolehMatikanLokal(locals.user!.id))) return fail(400, { message: TERKUNCI });
		const d = beda(cur, r.data);
		if (!d.length) return { ok: 'Tidak ada yang berubah.' };
		const id = await saveConfig(r.data, String(f.get('catatan') ?? '').trim().slice(0, 200) || d.join(', '), locals.user!.id);
		await audit(locals.user!.id, 'konfigurasi.simpan', `v${id}`, { bidang: d });
		return { ok: `Versi ${id} berlaku.` };
	},
	kembalikan: async ({ request, locals }) => {
		const id = Number((await request.formData()).get('id')), [v] = Number.isInteger(id) ? await db.select().from(t.configVersions).where(eq(t.configVersions.id, id)) : [], r = configSchema.safeParse(v?.data);
		if (!v || !r.success) return fail(400, { message: 'Versi itu tidak bisa dipakai lagi.' });
		if (!r.data.account.localLogin && !(await bolehMatikanLokal(locals.user!.id))) return fail(400, { message: TERKUNCI });
		// Donasi tidak ikut dikembalikan: menyalakannya butuh pernyataan izin tersendiri.
		const n = await saveConfig({ ...r.data, donation: (await getConfig()).donation }, `Kembali ke versi ${id}`, locals.user!.id);
		await audit(locals.user!.id, 'konfigurasi.kembalikan', `v${n}`, { dari: id });
		return { ok: `Isi versi ${id} berlaku lagi sebagai versi ${n}.` };
	}
};
