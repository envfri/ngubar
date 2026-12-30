import { error, fail } from '@sveltejs/kit';
import { desc, eq, sql } from 'drizzle-orm';
import { audit } from '#lib/server/audit.ts';
import { db, t } from '#lib/server/db/index.ts';
import { noShows } from '#lib/server/invitations.ts';
import { sanction } from '#lib/server/moderation.ts';
import { notify } from '#lib/server/notify.ts';
import { identitiesOf, publicUsers, refreshNameMatch } from '#lib/server/users.ts';
import { umur } from '#lib/shared/time.ts';
import type { Actions, PageServerLoad } from './$types';
const get = async (id: string) => { const [u] = /^[0-9a-f-]{36}$/.test(id) ? await db.select().from(t.users).where(eq(t.users.id, id)) : []; if (!u) error(404, 'Tidak ditemukan'); return u; };
export const load: PageServerLoad = async ({ params, locals }) => {
	const u = await get(params.id);
	await audit(locals.user!.id, 'pengguna.dibuka', u.id);
	const [ids, sanksi, laporan, [n], absen, pu] = await Promise.all([identitiesOf(u.id), db.select().from(t.sanctions).where(eq(t.sanctions.userId, u.id)).orderBy(desc(t.sanctions.id)), db.select().from(t.reports).where(eq(t.reports.reportedId, u.id)).orderBy(desc(t.reports.id)),
		db.execute<{ host: number; ikut: number }>(sql`select count(*) filter (where is_host)::int host, count(*) filter (where not is_host)::int ikut from participants where user_id = ${u.id} and status = 'joined'`), noShows(u.id, 365), publicUsers([u.id])]);
	return { p: pu.get(u.id)!, u: { id: u.id, nama: u.fullName, email: u.email, nomor: u.phone, lahir: u.birthDate, umur: umur(u.birthDate), gender: u.gender, status: u.status, until: u.restrictedUntil, alasan: u.statusReason, hidden: u.hidden, match: u.nameMatch, role: u.role, at: u.createdAt }, ids: ids.map((i) => ({ p: i.provider, nama: i.name, email: i.email })), sanksi: sanksi.map((s) => ({ id: s.id, kind: s.kind, reason: s.reason, at: s.createdAt })), laporan: laporan.map((r) => ({ id: r.id, category: r.category, status: r.status, at: r.createdAt })), n, absen };
};
export const actions: Actions = {
	nama: async ({ params, request, locals }) => {
		const u = await get(params.id), ok = (await request.formData()).get('ok') === '1';
		await db.update(t.users).set({ nameMatch: ok ? 'approved' : 'rejected' }).where(eq(t.users.id, u.id));
		await audit(locals.user!.id, ok ? 'nama.setujui' : 'nama.tolak', u.id);
		await notify([u.id], ok ? 'nama-cocok' : 'nama-ditolak', { url: '/akun', vars: {} });
		return { ok: ok ? 'Nama disetujui.' : 'Nama ditolak. Pengguna diberi tahu cara memperbaikinya.' };
	},
	data: async ({ params, request, locals }) => {
		const u = await get(params.id), f = await request.formData(), nama = String(f.get('nama') ?? '').trim(), g = String(f.get('gender')), lahir = String(f.get('lahir') ?? '');
		if (nama.length < 3 || nama.length > 80 || !/^\d{4}-\d{2}-\d{2}$/.test(lahir) || Number.isNaN(Date.parse(lahir))) return fail(400, { message: 'Nama atau tanggal lahir tidak valid.' });
		const ubah = [...(nama !== u.fullName ? ['nama'] : []), ...(lahir !== u.birthDate ? ['tanggal lahir'] : []), ...((g || null) !== u.gender ? ['gender'] : [])];
		if (!ubah.length) return { ok: 'Tidak ada yang berubah.' };
		await db.update(t.users).set({ fullName: nama, birthDate: lahir, gender: g === 'cewek' || g === 'cowok' ? g : null }).where(eq(t.users.id, u.id));
		if (nama !== u.fullName) await refreshNameMatch(u.id);
		await audit(locals.user!.id, 'pengguna.ubah', u.id, { bidang: ubah });
		return { ok: 'Data tersimpan.' };
	},
	sanksi: async ({ params, request, locals }) => {
		const u = await get(params.id), f = await request.formData(), k = String(f.get('jenis')) as 'warning', alasan = String(f.get('alasan') ?? '').trim().slice(0, 500);
		if (!['warning', 'restrict', 'suspend', 'close', 'restore'].includes(k)) return fail(400, { message: 'Pilih tindakan.' });
		if (u.role !== 'user') return fail(400, { message: 'Cabut dulu peran adminnya di halaman Peran.' });
		if (alasan.length < 5) return fail(400, { message: 'Tulis alasan yang akan dibaca orangnya.' });
		await sanction(locals.user!, u, k, alasan, Math.min(365, Math.max(1, Number(f.get('hari')) || 14)));
		return { ok: 'Tindakan diterapkan.' };
	}
};
