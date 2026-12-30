import { error, fail, redirect } from '@sveltejs/kit';
import { isMember } from '#lib/server/chat.ts';
import { getConfig } from '#lib/server/config.ts';
import { bolehBingkai, getInvitation, participantsOf } from '#lib/server/invitations.ts';
import { answerSafe, noteSafe } from '#lib/server/safe.ts';
import { publicUsers } from '#lib/server/users.ts';
import type { Actions, PageServerLoad } from './$types';
async function ambil(code: string, userId: string) {
	const inv = await getInvitation(code);
	if (!inv) error(404, 'Tidak ditemukan');
	const me = await isMember(inv.raw.id, userId);
	if (!me) redirect(303, `/a/${code}`);
	return { inv, me };
}
export const load: PageServerLoad = async ({ params, locals }) => {
	const { inv, me } = await ambil(params.code, locals.user!.id), lain = (await participantsOf(inv.raw.id)).filter((p) => p.status === 'joined' && p.userId !== locals.user!.id);
	const pu = await publicUsers(lain.map((p) => p.userId));
	const c = await getConfig();
	return { bingkai: bolehBingkai(inv.raw, me, c), code: params.code, kafe: inv.place.name, mulai: inv.raw.startsAt <= new Date(), safe: me.safe, ada: !!me.safeNote, lain: [...pu.values()], kontak: c.site.contactEmail };
};
export const actions: Actions = {
	jawab: async ({ params, locals, request }) => {
		const { inv } = await ambil(params.code, locals.user!.id);
		if (inv.raw.startsAt > new Date()) return fail(400, { message: 'Ajakannya belum mulai.' });
		await answerSafe(locals.user!, inv.raw, (await request.formData()).get('aman') === '1' ? 'ok' : 'help', inv.place.name);
		return { ok: true };
	},
	cerita: async ({ params, locals, request }) => {
		const { inv } = await ambil(params.code, locals.user!.id), note = String((await request.formData()).get('cerita') ?? '').trim().slice(0, 1000);
		if (note) await noteSafe(locals.user!, inv.raw, note);
		return { terkirim: true };
	}
};
