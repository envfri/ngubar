import { redirect } from '@sveltejs/kit';
import { consentAll, fill, pendingConsents } from '#lib/server/legal.ts';
import { markdown } from '#lib/shared/md.ts';
import type { Actions, PageServerLoad } from './$types';
export const load: PageServerLoad = async ({ locals }) => {
	const u = locals.user!;
	if (!u.onboardedAt) redirect(303, '/daftar');
	const docs = await pendingConsents(u.id);
	if (!docs.length) redirect(303, '/');
	return { docs: await Promise.all(docs.map(async (d) => ({ slug: d.slug, title: d.title, html: markdown(await fill(d.body)) }))) };
};
export const actions: Actions = {
	default: async ({ locals }) => { if (locals.user) await consentAll(locals.user.id); redirect(303, '/'); }
};
