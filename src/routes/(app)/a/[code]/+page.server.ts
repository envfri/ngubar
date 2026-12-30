import { error, fail, redirect } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import { chatOpen } from '#lib/server/chat.ts';
import { linkedinTerlihat } from '#lib/server/linkedin.ts';
import { getConfig } from '#lib/server/config.ts';
import { db, t } from '#lib/server/db/index.ts';
import { env } from '#lib/server/env.ts';
import { antrean, bolehBingkai, cancel, confirmComing, decide, getInvitation, join, joinBlocker, leave, participantsOf, perluAman, voteAttendance, wait } from '#lib/server/invitations.ts';
import { googleReady } from '#lib/server/google.ts';
import { enforceNoShow } from '#lib/server/moderation.ts';
import { allow } from '#lib/server/ratelimit.ts';
import { blockedIds, publicUsers } from '#lib/server/users.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals }) => {
	const inv = await getInvitation(params.code), u = locals.user?.onboardedAt ? locals.user : null;
	if (!inv) error(404, 'Tidak ditemukan');
	const c = await getConfig(), ps = await participantsOf(inv.raw.id);
	const me = u ? (ps.find((p) => p.userId === u.id) ?? null) : null, dalam = me?.status === 'joined';
	if (inv.raw.status === 'removed' && !dalam) error(404, 'Tidak ditemukan');
	const [h] = await db.select({ hidden: t.users.hidden, status: t.users.status }).from(t.users).where(eq(t.users.id, inv.raw.hostId));
	if (!dalam && (h.hidden || h.status === 'suspended' || h.status === 'closed')) error(404, 'Tidak ditemukan');
	if (u && !dalam && (await blockedIds(u.id)).has(inv.raw.hostId)) error(404, 'Tidak ditemukan');
	const base = { origin: env.origin, minUsia: inv.category.minAge, peta: { style: c.map.styleUrl }, bolehFoto: c.map.allowPhotos, google: !!u && !inv.card.place.foto.length && (await googleReady()) };
	// Tautan yang dibagikan bisa dibuka siapa saja, tetapi pengunjung hanya melihat seperlunya.
	if (!u) return { ...base, tamu: true as const, namaLengkap: null, a: { ...inv.card, hostGender: null, host: { ...inv.card.host, id: '', bio: '', city: '', avatar: null } }, peserta: [], menunggu: [], me: null, tunggu: null, bolehTunggu: false, aman: false, bingkai: false, halangan: null, chat: false, suara: {} as Record<string, boolean>, linkedin: {} as Record<string, string> };
	const isHost = inv.raw.hostId === u.id, shown = ps.filter((p) => p.status === 'joined' || (isHost && p.status === 'pending'));
	const pu = await publicUsers(shown.map((p) => p.userId));
	const votes = dalam ? await db.select().from(t.attendanceVotes).where(and(eq(t.attendanceVotes.invitationId, inv.raw.id), eq(t.attendanceVotes.voterId, u.id))) : [];
	return {
		...base, linkedin: dalam ? await linkedinTerlihat(u.id, shown.map((p) => p.userId)) : {}, tamu: false as const, namaLengkap: u.linkedinCek === 'ditolak' ? u.fullName : null, a: inv.card,
		peserta: ps.filter((p) => p.status === 'joined').map((p) => ({ u: pu.get(p.userId)!, isHost: p.isHost, sampai: dalam && !!p.arrivedAt, jadi: dalam && !!p.confirmedAt })),
		menunggu: ps.filter((p) => isHost && p.status === 'pending').map((p) => pu.get(p.userId)!),
		me: me ? { status: me.status, isHost, confirmed: !!me.confirmedAt, attendance: me.attendance } : null,
		tunggu: me?.status === 'waiting' ? { ke: antrean(ps).findIndex((p) => p.userId === u.id) + 1, sampai: me.offeredUntil && me.offeredUntil > new Date() ? me.offeredUntil : null } : isHost && ps.some((p) => p.status === 'waiting') ? { ke: 0, sampai: null, jumlah: antrean(ps).length } : null,
		bolehTunggu: c.invite.waitlist && inv.raw.startsAt > new Date(), aman: perluAman(inv.raw, me), bingkai: bolehBingkai(inv.raw, me, c),
		halangan: me?.status === 'joined' || me?.status === 'pending' || me?.status === 'waiting' ? null : joinBlocker(u, inv.raw, inv.category, c),
		chat: dalam && chatOpen(inv.raw, c.safety.chatCloseHours), suara: Object.fromEntries(votes.map((v) => [v.targetId, v.present])) as Record<string, boolean>
	};
};
const bad = (m: string, fix?: string) => fail(400, { message: m, fix: fix ?? null });
export const actions: Actions = {
	gabung: async ({ params, locals }) => {
		const u = locals.user!;
		if (!allow(`gabung:${u.id}`, 20, 600)) return bad('Terlalu sering mencoba. Tunggu beberapa menit.');
		const r = await join(u, params.code, await getConfig());
		return r.ok ? { ok: r.status } : bad(r.message, r.fix);
	},
	tunggu: async ({ params, locals }) => {
		if (!allow(`gabung:${locals.user!.id}`, 20, 600)) return bad('Terlalu sering mencoba. Tunggu beberapa menit.');
		const r = await wait(locals.user!, params.code, await getConfig());
		return r.ok ? { ok: 'tunggu' } : bad(r.message, r.fix);
	},
	keluar: async ({ params, locals }) => { const r = await leave(locals.user!, params.code); return r.ok ? { ok: 'keluar' } : bad(r.message); },
	putuskan: async ({ params, locals, request }) => {
		const f = await request.formData(), r = await decide(locals.user!, params.code, String(f.get('id')), f.get('terima') === '1');
		return r.ok ? { ok: 'putus' } : bad(r.message);
	},
	batalkan: async ({ params, locals, request }) => {
		const inv = await getInvitation(params.code);
		if (!inv || inv.raw.hostId !== locals.user!.id) return bad('Ajakan tidak ditemukan.');
		if (!(await cancel(inv.raw, String((await request.formData()).get('alasan') ?? '').trim().slice(0, 200)))) return bad('Ajakan ini sudah ditutup.');
		redirect(303, '/ajakanku');
	},
	jadi: async ({ params, locals }) => { const inv = await getInvitation(params.code); if (inv) await confirmComing(locals.user!, inv.raw); return { ok: 'jadi' }; },
	hadir: async ({ params, locals, request }) => {
		const inv = await getInvitation(params.code), f = await request.formData(), id = String(f.get('id'));
		if (!inv) return bad('Ajakan tidak ditemukan.');
		const r = await voteAttendance(locals.user!, inv.raw, id, f.get('datang') === '1');
		if (!r.ok) return bad(r.message);
		await enforceNoShow(id, await getConfig());
		return { ok: 'hadir' };
	}
};
