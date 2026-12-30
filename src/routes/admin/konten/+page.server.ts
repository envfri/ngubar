import { fail } from '@sveltejs/kit';
import { audit } from '#lib/server/audit.ts';
import { consentAll, currentDocs, isLegal, LEGAL, saveDoc } from '#lib/server/legal.ts';
import type { Actions, PageServerLoad } from './$types';
export const load: PageServerLoad = async ({ url }) => {
	const docs = await currentDocs(), slug = url.searchParams.get('dok') ?? 'aturan-main', d = docs.find((x) => x.slug === slug) ?? docs[0];
	return { daftar: docs.map((x) => ({ slug: x.slug, title: x.title, version: x.version })), d: { slug: d.slug, title: d.title, body: d.body, version: d.version, at: d.createdAt, wajib: isLegal(d.slug) && LEGAL[d.slug].consent } };
};
export const actions: Actions = {
	default: async ({ request, locals }) => {
		const f = await request.formData(), slug = String(f.get('slug')), title = String(f.get('title') ?? '').trim(), body = String(f.get('body') ?? '').trim();
		if (!isLegal(slug) || title.length < 3 || body.length < 20 || body.length > 50000) return fail(400, { message: 'Judul atau isi terlalu pendek.' });
		const v = await saveDoc(slug, title.slice(0, 80), body, f.get('ulang') === 'on', locals.user!.id);
		await consentAll(locals.user!.id); // penulisnya tidak perlu menyetujui ulang tulisannya sendiri
		await audit(locals.user!.id, 'konten.simpan', slug, { versi: v, setujuUlang: f.get('ulang') === 'on' });
		return { ok: `${title} versi ${v} berlaku.` };
	}
};
