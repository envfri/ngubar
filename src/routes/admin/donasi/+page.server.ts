import { fail } from '@sveltejs/kit';
import { audit } from '#lib/server/audit.ts';
import { getConfig, saveConfig } from '#lib/server/config.ts';
import { configSchema } from '#lib/shared/config.ts';
import type { Actions, PageServerLoad } from './$types';
export const load: PageServerLoad = async () => ({ d: (await getConfig()).donation });
export const actions: Actions = {
	default: async ({ request, locals }) => {
		const f = await request.formData(), donation = { enabled: f.get('enabled') === 'on', url: String(f.get('url') ?? '').trim() };
		if (donation.enabled && !donation.url) return fail(400, { message: 'Isi tautan donasi sebelum menyalakannya.' });
		if (donation.enabled && f.get('izin') !== 'on') return fail(400, { message: 'Centang pernyataan izin dulu.' });
		const r = configSchema.safeParse({ ...(await getConfig()), donation });
		if (!r.success) return fail(400, { message: r.error.issues[0].message });
		await saveConfig(r.data, donation.enabled ? 'Donasi dinyalakan' : 'Donasi dimatikan', locals.user!.id);
		await audit(locals.user!.id, 'donasi.simpan', '', donation);
		return { ok: 'Tersimpan.' };
	}
};
