import { error } from '@sveltejs/kit';
import { currentDocs, fill } from '#lib/server/legal.ts';
import { markdown } from '#lib/shared/md.ts';
import { hariLengkap } from '#lib/shared/time.ts';
import type { PageServerLoad } from './$types';
export const load: PageServerLoad = async ({ params }) => {
	const docs = await currentDocs(), d = docs.find((x) => x.slug === params.slug);
	if (!d) error(404, 'Tidak ditemukan');
	return { title: d.title, version: d.version, at: hariLengkap(d.createdAt), html: markdown(await fill(d.body)), docs: docs.map((x) => ({ slug: x.slug, title: x.title })) };
};
