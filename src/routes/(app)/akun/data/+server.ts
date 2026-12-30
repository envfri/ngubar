import { eq } from 'drizzle-orm';
import { myAreas } from '#lib/server/area.ts';
import { db, t } from '#lib/server/db/index.ts';
import { allow } from '#lib/server/ratelimit.ts';
import { identitiesOf } from '#lib/server/users.ts';
import type { RequestHandler } from './$types';
/** Unduh seluruh data milik pengguna sendiri (hak akses menurut UU PDP). */
export const GET: RequestHandler = async ({ locals }) => {
	const u = locals.user!;
	if (!allow(`unduh:${u.id}`, 5, 3600)) return new Response('Terlalu sering mengunduh. Coba lagi nanti.', { status: 429 });
	const { totpSecret: _a, totpLastStep: _b, ...akun } = u;
	const [ids, ajakan, ikut, pesan, laporan, setuju, notif] = await Promise.all([
		identitiesOf(u.id), db.select().from(t.invitations).where(eq(t.invitations.hostId, u.id)), db.select().from(t.participants).where(eq(t.participants.userId, u.id)), db.select().from(t.messages).where(eq(t.messages.userId, u.id)),
		db.select({ kategori: t.reports.category, detail: t.reports.detail, status: t.reports.status, dibuat: t.reports.createdAt }).from(t.reports).where(eq(t.reports.reporterId, u.id)), db.select().from(t.consents).where(eq(t.consents.userId, u.id)), db.select().from(t.notifications).where(eq(t.notifications.userId, u.id))
	]);
	return new Response(JSON.stringify({ akun, akunTertaut: ids, ajakan, keikutsertaan: ikut, pesan, laporanYangDibuat: laporan, persetujuan: setuju, notifikasi: notif, areaDipantau: await myAreas(u.id) }, null, 2), { headers: { 'content-type': 'application/json; charset=utf-8', 'content-disposition': 'attachment; filename="data-ngubar.json"' } });
};
