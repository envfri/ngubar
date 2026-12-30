import { and, countDistinct, eq, gt, inArray, sql } from 'drizzle-orm';
import type { Config } from '../shared/config.ts';
import { LAPORAN } from '../shared/rules.ts';
import { audit } from './audit.ts';
import { endAllSessions } from './auth.ts';
import { getConfig } from './config.ts';
import { db, t } from './db/index.ts';
import type { User } from './db/schema.ts';
import { cancel, noShows } from './invitations.ts';
import { notify } from './notify.ts';
import { deny, identitiesOf, publicUsers, undeny } from './users.ts';
import { disconnect } from './ws.ts';

/** Apakah pelapor benar-benar pernah berinteraksi: satu ajakan yang sudah mulai, atau pernah dikirimi pesan oleh terlapor. */
async function interacted(reporter: string, reported: string) {
	const r = await db.execute(sql`select 1 from participants x
		join participants y using (invitation_id) join invitations i on i.id = x.invitation_id
		where x.user_id = ${reporter} and y.user_id = ${reported} and x.ever_joined and y.ever_joined
		and ((x.status = 'joined' and y.status = 'joined' and i.starts_at < now() and i.status in ('open','completed'))
			or exists (select 1 from messages m where m.invitation_id = i.id and m.user_id = y.user_id)) limit 1`);
	return r.length > 0;
}

export async function report(by: User, reportedId: string, category: string, detail: string, invitationId: string | null): Promise<{ ok: boolean; message: string }> {
	if (!Object.hasOwn(LAPORAN, category)) return { ok: false, message: 'Pilih alasan laporan.' };
	if (by.id === reportedId) return { ok: false, message: 'Kamu tidak bisa melaporkan diri sendiri.' };
	const [him] = await db.select().from(t.users).where(eq(t.users.id, reportedId));
	if (!him) return { ok: false, message: 'Orang ini tidak ditemukan.' };
	const dup = await db.select({ id: t.reports.id }).from(t.reports).where(and(eq(t.reports.reporterId, by.id), eq(t.reports.reportedId, reportedId), eq(t.reports.category, category), eq(t.reports.status, 'open')));
	if (dup.length) return { ok: true, message: 'Laporanmu sebelumnya masih kami tinjau.' };
	const { severe } = LAPORAN[category];
	await db.insert(t.reports).values({ reporterId: by.id, reportedId, invitationId, category, detail: detail.trim().slice(0, 1000), severe });
	const c = await getConfig();
	// Tindakan otomatis hanya dari pelapor yang pernah seajakan, supaya orang iseng tidak bisa menjatuhkan akun mana pun.
	if (await interacted(by.id, reportedId)) {
		if (severe && c.safety.suspendOnSevere && him.status === 'active' && him.role === 'user') {
			await sanction(null, him, 'suspend', `Laporan: ${LAPORAN[category].label}. Akun ditangguhkan sampai admin selesai meninjau.`);
		} else if (!him.hidden) {
			const [{ n }] = await db.select({ n: countDistinct(t.reports.reporterId) }).from(t.reports).where(and(eq(t.reports.reportedId, reportedId), eq(t.reports.status, 'open')));
			if (n >= c.safety.autoHideReports && him.role === 'user') {
				await db.update(t.users).set({ hidden: true }).where(eq(t.users.id, reportedId));
				await audit(null, 'akun.sembunyi-otomatis', reportedId, { laporan: n });
			}
		}
	}
	const mods = await db.select({ id: t.users.id }).from(t.users).where(inArray(t.users.role, ['owner', 'moderator']));
	const pu = (await publicUsers([reportedId])).get(reportedId)!;
	await notify(mods.map((m) => m.id), 'admin', { url: '/admin/laporan', vars: { kategori: LAPORAN[category].label, orang: pu.nama } });
	return { ok: true, message: 'Terima kasih. Laporanmu kami tinjau, dan orang ini tidak diberi tahu siapa pelapornya.' };
}

const JUDUL = { warning: 'Peringatan untuk akunmu', restrict: 'Akunmu dibatasi sementara', suspend: 'Akunmu ditangguhkan', close: 'Akunmu ditutup', restore: 'Akunmu sudah pulih' } as const;
export async function sanction(by: User | null, u: User, kind: keyof typeof JUDUL, reason: string, days = 14) {
	const until = kind === 'restrict' ? new Date(Date.now() + days * 864e5) : null;
	await db.insert(t.sanctions).values({ userId: u.id, kind, reason, until, byId: by?.id ?? null });
	const set: Partial<typeof t.users.$inferInsert> =
		kind === 'restrict' ? { status: 'restricted', restrictedUntil: until, statusReason: reason }
		: kind === 'suspend' ? { status: 'suspended', statusReason: reason }
		: kind === 'close' ? { status: 'closed', statusReason: reason }
		: kind === 'restore' ? { status: 'active', restrictedUntil: null, statusReason: null, hidden: false } : {};
	if (Object.keys(set).length) await db.update(t.users).set(set).where(eq(t.users.id, u.id));
	await audit(by?.id ?? null, `akun.${kind}`, u.id, { alasan: reason, ...(until ? { sampai: until } : {}) });
	const subs = [...(await identitiesOf(u.id)).map((i) => `${i.provider}:${i.subject}`), ...(u.linkedin && u.linkedinCek !== 'ditolak' ? [`linkedin:${u.linkedin}`] : [])];
	if (kind === 'close') { await deny(u, subs, 'ditutup', null); await endAllSessions(u.id); disconnect(u.id); }
	if (kind === 'restore') await undeny(u, subs);
	if (kind === 'restrict' || kind === 'suspend' || kind === 'close') {
		const open = await db.select().from(t.invitations).where(and(eq(t.invitations.hostId, u.id), eq(t.invitations.status, 'open'), gt(t.invitations.endsAt, new Date())));
		for (const i of open) await cancel(i, 'Host tidak bisa melanjutkan ajakan ini.');
		const joined = await db.select({ id: t.invitations.id }).from(t.participants).innerJoin(t.invitations, eq(t.invitations.id, t.participants.invitationId))
			.where(and(eq(t.participants.userId, u.id), inArray(t.participants.status, ['joined', 'pending', 'waiting']), eq(t.participants.isHost, false), eq(t.invitations.status, 'open')));
		if (joined.length) await db.update(t.participants).set({ status: 'removed', offeredUntil: null }).where(and(eq(t.participants.userId, u.id), inArray(t.participants.invitationId, joined.map((j) => j.id))));
	}
	if (kind !== 'close') await notify([u.id], 'sanksi', { url: '/akun', vars: { tindakan: JUDUL[kind], alasan: reason || 'Kamu bisa membuat dan mengikuti ajakan lagi.' } });
}

/** Batasi otomatis setelah beberapa kali tidak datang. */
export async function enforceNoShow(userId: string, c: Config) {
	const [u] = await db.select().from(t.users).where(eq(t.users.id, userId));
	if (!u || u.status !== 'active') return;
	const n = await noShows(userId, c.safety.noShowWindowDays);
	if (n < c.safety.noShowLimit) return;
	const [last] = await db.select({ at: sql<Date | null>`max(${t.sanctions.createdAt})` }).from(t.sanctions).where(and(eq(t.sanctions.userId, userId), eq(t.sanctions.kind, 'restrict')));
	// Sekali untuk setiap jendela, supaya absen lama tidak menghukum dua kali.
	if (last?.at && Date.now() - new Date(last.at).getTime() < c.safety.noShowWindowDays * 864e5) return;
	await sanction(null, u, 'restrict', `Kamu tercatat ${n} kali tidak datang dalam ${c.safety.noShowWindowDays} hari terakhir.`, c.safety.noShowRestrictDays);
}
