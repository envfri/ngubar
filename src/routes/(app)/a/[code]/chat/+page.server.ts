import { error, redirect } from '@sveltejs/kit';
import { chatClosesAt, chatOpen, isMember, listMessages, markRead } from '#lib/server/chat.ts';
import { getConfig } from '#lib/server/config.ts';
import { getInvitation, participantsOf } from '#lib/server/invitations.ts';
import { ruangChat } from '#lib/server/ruang.ts';
import { publicUsers } from '#lib/server/users.ts';
import type { PageServerLoad } from './$types';
export const load: PageServerLoad = async ({ params, locals }) => {
	const inv = await getInvitation(params.code), u = locals.user!;
	if (!inv) error(404, 'Tidak ditemukan');
	if (!(await isMember(inv.raw.id, u.id))) redirect(303, `/a/${params.code}`);
	const c = await getConfig(), [pesan, ps] = await Promise.all([listMessages(inv.raw.id), participantsOf(inv.raw.id)]);
	if (pesan.length) await markRead(inv.raw.id, u.id, pesan.at(-1)!.id);
	const orang = await publicUsers([...ps.map((p) => p.userId), ...pesan.flatMap((p) => (p.userId ? [p.userId] : []))]);
	return {
		ruang: await ruangChat(u.id, c), code: params.code, kafe: inv.place.name, tz: inv.place.tz, startsAt: inv.raw.startsAt, endsAt: inv.raw.endsAt, hostId: inv.raw.hostId, buka: chatOpen(inv.raw, c.safety.chatCloseHours), tutup: chatClosesAt(inv.raw, c.safety.chatCloseHours),
		jamTutup: c.safety.chatCloseHours, hariFoto: c.storage.photoDays, anggota: ps.filter((p) => p.status === 'joined').map((p) => p.userId), sampai: ps.some((p) => p.userId === u.id && p.arrivedAt), orang: Object.fromEntries(orang), pesan
	};
};
