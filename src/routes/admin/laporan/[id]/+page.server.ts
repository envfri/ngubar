import { error, fail, redirect } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import { audit } from '#lib/server/audit.ts';
import { listMessages } from '#lib/server/chat.ts';
import { db, t } from '#lib/server/db/index.ts';
import { cancel } from '#lib/server/invitations.ts';
import { sanction } from '#lib/server/moderation.ts';
import { publicUsers } from '#lib/server/users.ts';
import type { Actions, PageServerLoad } from './$types';
const get = async (id: string) => (/^\d{1,15}$/.test(id) ? (await db.select().from(t.reports).where(eq(t.reports.id, Number(id))))[0] : undefined);
export const load: PageServerLoad = async ({ params }) => {
	const r = await get(params.id);
	if (!r) error(404, 'Tidak ditemukan');
	const [u] = await db.select().from(t.users).where(eq(t.users.id, r.reportedId)), pu = await publicUsers([r.reportedId, ...(r.reporterId ? [r.reporterId] : [])]);
	const others = await db.select().from(t.reports).where(eq(t.reports.reportedId, r.reportedId)), sanksi = await db.select().from(t.sanctions).where(eq(t.sanctions.userId, r.reportedId));
	const [i] = r.invitationId ? await db.select({ i: t.invitations, p: t.places }).from(t.invitations).innerJoin(t.places, eq(t.places.id, t.invitations.placeId)).where(eq(t.invitations.id, r.invitationId)) : [];
	return { r: { id: r.id, category: r.category, detail: r.detail, severe: r.severe, status: r.status, at: r.createdAt, resolution: r.resolution }, orang: pu.get(r.reportedId)!, pelapor: r.reporterId ? pu.get(r.reporterId)! : null, akun: { status: u.status, hidden: u.hidden },
		ajakan: i ? { code: i.i.code, kafe: i.p.name, at: i.i.startsAt, status: i.i.status } : null, lain: others.filter((o) => o.id !== r.id).map((o) => ({ id: o.id, category: o.category, at: o.createdAt, status: o.status })), sanksi: sanksi.map((s) => ({ id: s.id, kind: s.kind, reason: s.reason, at: s.createdAt })) };
};
export const actions: Actions = {
	// Isi chat baru dimuat setelah diminta, dan setiap pembukaan tercatat.
	chat: async ({ params, locals }) => {
		const r = await get(params.id);
		if (!r?.invitationId) return fail(400, { message: 'Laporan ini tidak terkait ajakan.' });
		if (r.status !== 'open') return fail(400, { message: 'Chat hanya bisa dibuka selama laporan masih ditinjau.' });
		await audit(locals.user!.id, 'chat.dibuka', r.invitationId, { laporan: r.id });
		const m = await listMessages(r.invitationId), pu = await publicUsers(m.flatMap((x) => (x.userId ? [x.userId] : [])));
		return { chat: m.map((x) => ({ id: x.id, nama: x.userId ? (pu.get(x.userId)?.nama ?? '?') : null, body: x.body, photo: x.photo, at: x.at, dia: x.userId === r.reportedId })) };
	},
	putus: async ({ params, locals, request }) => {
		const r = await get(params.id), f = await request.formData(), a = String(f.get('aksi')), alasan = String(f.get('alasan') ?? '').trim().slice(0, 500);
		if (!r) error(404, 'Tidak ditemukan');
		const [u] = await db.select().from(t.users).where(eq(t.users.id, r.reportedId));
		if (u.role !== 'user' && a !== 'tolak') return fail(400, { message: 'Akun admin hanya bisa ditindak setelah perannya dicabut pemilik.' });
		const L: Record<string, string> = { tolak: 'Laporan ditolak', warning: 'Peringatan', restrict: 'Dibatasi', suspend: 'Ditangguhkan', close: 'Akun ditutup' };
		if (!Object.hasOwn(L, a)) return fail(400, { message: 'Pilih tindakan.' });
		if (a !== 'tolak' && alasan.length < 5) return fail(400, { message: 'Tulis alasan yang akan dibaca orangnya.' });
		if (a !== 'tolak') await sanction(locals.user!, u, a as 'warning', alasan, Math.min(365, Math.max(1, Number(f.get('hari')) || 14)));
		await db.update(t.reports).set({ status: a === 'tolak' ? 'dismissed' : 'actioned', resolution: L[a], handledBy: locals.user!.id, handledAt: new Date() }).where(f.get('semua') === 'on' ? and(eq(t.reports.reportedId, r.reportedId), eq(t.reports.status, 'open')) : eq(t.reports.id, r.id));
		await audit(locals.user!.id, 'laporan.putus', String(r.id), { aksi: a });
		const open = await db.select({ id: t.reports.id }).from(t.reports).where(and(eq(t.reports.reportedId, r.reportedId), eq(t.reports.status, 'open')));
		if (!open.length && (a === 'tolak' || a === 'warning') && (u.hidden || u.status === 'suspended')) {
			if (u.status === 'suspended') await sanction(locals.user!, u, 'restore', a === 'tolak' ? 'Laporan sudah ditinjau dan tidak terbukti. Maaf atas gangguannya.' : 'Akunmu dibuka lagi setelah ditinjau.');
			else await db.update(t.users).set({ hidden: false }).where(eq(t.users.id, u.id));
		}
		redirect(303, '/admin/laporan');
	},
	hentikan: async ({ params, locals }) => {
		const r = await get(params.id), [i] = r?.invitationId ? await db.select().from(t.invitations).where(eq(t.invitations.id, r.invitationId)) : [];
		if (!i || !(await cancel(i, 'Ajakan dihentikan admin setelah ditinjau.', 'removed'))) return fail(400, { message: 'Ajakan ini sudah tidak terbuka.' });
		await audit(locals.user!.id, 'ajakan.hentikan', i.code);
		return { ok: 'Ajakan dihentikan dan pesertanya dikabari.' };
	}
};
