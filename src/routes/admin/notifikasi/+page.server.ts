import { fail } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { audit } from '#lib/server/audit.ts';
import { getConfig } from '#lib/server/config.ts';
import { db, t } from '#lib/server/db/index.ts';
import { clearTemplateCache, TEMPLATES, type TemplateType } from '#lib/server/templates.ts';
import type { Actions, PageServerLoad } from './$types';
export const load: PageServerLoad = async () => {
	const rows = new Map((await db.select().from(t.templates)).map((r) => [r.type, r])), c = await getConfig();
	return { kanal: c.notify, tpl: Object.entries(TEMPLATES).map(([type, d]) => ({ type, label: d.label, email: d.email, title: rows.get(type)?.title ?? d.title, body: rows.get(type)?.body ?? d.body, ubah: rows.has(type), vars: [...new Set([...`${d.title} ${d.body}`.matchAll(/\{\w+\}/g)].map((m) => m[0]))] })) };
};
export const actions: Actions = {
	default: async ({ request, locals }) => {
		const f = await request.formData(), type = String(f.get('type')) as TemplateType, title = String(f.get('title') ?? '').trim(), body = String(f.get('body') ?? '').trim();
		if (!Object.hasOwn(TEMPLATES, type)) return fail(400, { message: 'Template tidak dikenal.' });
		if (f.get('bawaan') === '1') await db.delete(t.templates).where(eq(t.templates.type, type));
		else {
			if (!title || !body || title.length > 100 || body.length > 300) return fail(400, { message: 'Judul maksimal 100 karakter dan isi maksimal 300.' });
			await db.insert(t.templates).values({ type, title, body }).onConflictDoUpdate({ target: t.templates.type, set: { title, body, updatedAt: new Date() } });
		}
		clearTemplateCache(); await audit(locals.user!.id, 'template.simpan', type);
		return { ok: `${TEMPLATES[type].label}: tersimpan.` };
	}
};
