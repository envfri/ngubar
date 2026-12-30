import { desc, eq, sql } from 'drizzle-orm';
import { fail } from '@sveltejs/kit';
import { audit } from '#lib/server/audit.ts';
import { getConfig, saveConfig, secret } from '#lib/server/config.ts';
import { db, t } from '#lib/server/db/index.ts';
import { env } from '#lib/server/env.ts';
import { diskInfo } from '#lib/server/storage.ts';
import type { Actions, PageServerLoad } from './$types';
type R = Record<'aktif' | 'aktif_isi' | 'pengguna' | 'baru7' | 'harian' | 'hadir' | 'absen' | 'laporan' | 'selesai7' | 'ditahan7' | 'antre' | 'gagal' | 'db' | 'foto_n' | 'foto_b', number> & { tertua: Date | null };
/** Tiga syarat yang tidak mungkin dipenuhi selama Google dan LinkedIn belum terhubung. */
const SYARAT = ['hostRequiresLinkedin', 'namesMustMatch', 'duoRequiresTrusted'] as const;
export const load: PageServerLoad = async ({ locals }) => {
	const [r] = await db.execute<R>(sql`select
		(select count(*)::int from invitations where status = 'open' and ends_at > now()) aktif,
		(select count(distinct i.id)::int from invitations i join participants p on p.invitation_id = i.id and p.status = 'joined' and not p.is_host where i.status = 'open' and i.ends_at > now()) aktif_isi,
		(select count(*)::int from users where onboarded_at is not null and status <> 'closed') pengguna, (select count(*)::int from users where onboarded_at > now() - interval '7 days') baru7, (select count(*)::int from users where last_seen_at > now() - interval '1 day') harian,
		(select count(*)::int from participants p join invitations i on i.id = p.invitation_id where i.ends_at > now() - interval '7 days' and p.attendance = 'present') hadir, (select count(*)::int from participants p join invitations i on i.id = p.invitation_id where i.ends_at > now() - interval '7 days' and p.attendance = 'absent') absen,
		(select count(*)::int from reports where status = 'open') laporan, (select min(created_at) from reports where status = 'open') tertua, (select count(*)::int from invitations where status = 'completed' and ends_at > now() - interval '7 days') selesai7, (select count(*)::int from held_messages where created_at > now() - interval '7 days') ditahan7,
		(select count(*)::int from pgboss.job where name = 'kirim' and state in ('created','retry','active')) antre, (select count(*)::int from pgboss.job where name = 'kirim' and state = 'failed' and created_on > now() - interval '1 day') gagal,
		pg_database_size(current_database())::float8 db, (select count(*)::int from files) foto_n, (select coalesce(sum(bytes),0)::float8 from files) foto_b`);
	const tren = await db.execute<{ d: string; n: number }>(sql`select to_char(d, 'YYYY-MM-DD') d, (select count(*)::int from invitations i where i.status <> 'removed' and (i.starts_at at time zone 'Asia/Jakarta')::date = d::date) n from generate_series((now() at time zone 'Asia/Jakarta')::date - 13, (now() at time zone 'Asia/Jakarta')::date, interval '1 day') d`);
	const c = await getConfig(), awas: { t: string; h: string }[] = [], ada = async (...k: Parameters<typeof secret>[0][]) => (await Promise.all(k.map((x) => secret(x)))).every(Boolean);
	if (!c.site.controllerName || !c.site.contactEmail) awas.push({ t: 'Nama pengendali data atau email kontak belum diisi, dan tampil kosong di Kebijakan Privasi.', h: '/admin/konfigurasi' });
	if (!env.oidcMock && !(await ada('LINKEDIN_CLIENT_ID', 'LINKEDIN_CLIENT_SECRET'))) awas.push({ t: c.account.hostRequiresLinkedin ? 'Login LinkedIn belum dihubungkan, jadi belum ada yang bisa menjadi host.' : 'Login LinkedIn belum dihubungkan.', h: '/admin/integrasi' });
	if (!env.oidcMock && !(await ada('GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'))) awas.push({ t: 'Login Google belum dihubungkan.', h: '/admin/integrasi' });
	if (c.safety.turnstile && !(await ada('TURNSTILE_SITE_KEY', 'TURNSTILE_SECRET'))) awas.push({ t: 'Turnstile menyala di konfigurasi tetapi kuncinya belum diisi. Robot belum tersaring.', h: '/admin/integrasi' });
	if (c.notify.email && (!(await ada('MAILKETING_TOKEN')) || !c.notify.emailFrom)) awas.push({ t: 'Mailketing belum dihubungkan. Email tidak terkirim.', h: '/admin/integrasi' });
	const [cad] = await db.select().from(t.auditLog).where(eq(t.auditLog.action, 'cadangan.selesai')).orderBy(desc(t.auditLog.id)).limit(1);
	// Cadangan berjalan tiap pukul 02.00. Pemasangan yang umurnya belum lebih dari sehari memang belum punya.
	const [{ sejak }] = await db.select({ sejak: sql<string | null>`min(${t.users.createdAt})` }).from(t.users), baru = !!sejak && Date.now() - new Date(sejak).getTime() < 26 * 36e5;
	if (cad ? Date.now() - cad.createdAt.getTime() > 2 * 864e5 : !baru) awas.push({ t: cad ? 'Cadangan database terakhir lebih dari 2 hari lalu. Periksa ngubar-cadangan.timer di server.' : 'Database belum pernah dicadangkan. Nyalakan ngubar-cadangan.timer di server.', h: '/admin/integrasi' });
	const disk = await diskInfo();
	if (disk.free / disk.total < 0.1) awas.push({ t: 'Sisa disk server kurang dari 10%.', h: '/admin/integrasi' });
	const longgar = SYARAT.every((k) => !c.account[k]), siapLinkedin = !!env.oidcMock || (await ada('LINKEDIN_CLIENT_ID', 'LINKEDIN_CLIENT_SECRET'));
	return { coba: locals.user!.role !== 'owner' ? null : longgar ? 'nyala' : siapLinkedin ? null : 'tawar', r: { ...r, tertua: r.tertua ? new Date(r.tertua) : null }, tren: [...tren], awas, disk, cadangan: cad ? { at: cad.createdAt, r2: !!(cad.detail as { r2?: boolean }).r2 } : null, driver: c.storage.driver };
};
export const actions: Actions = {
	coba: async ({ request, locals }) => {
		if (locals.user!.role !== 'owner') return fail(403, { message: 'Hanya pemilik.' });
		const nyala = (await request.formData()).get('nyala') === '1', c = structuredClone(await getConfig());
		for (const k of SYARAT) c.account[k] = !nyala;
		const v = await saveConfig(c, nyala ? 'Mode uji coba dinyalakan' : 'Mode uji coba dimatikan', locals.user!.id);
		await audit(locals.user!.id, 'konfigurasi.simpan', `v${v}`, { bidang: SYARAT.map((k) => `account.${k}`) });
		return { ok: true };
	}
};
