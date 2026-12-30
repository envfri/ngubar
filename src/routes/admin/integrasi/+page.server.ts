import { fail } from '@sveltejs/kit';
import { audit } from '#lib/server/audit.ts';
import { getConfig, SECRET_KEYS, secretSource, setSecret, type SecretKey } from '#lib/server/config.ts';
import { alamatWebhook, catat, emailCredits, emailHtml, kesehatanEmail, pengirimSah, sendEmail } from '#lib/server/email.ts';
import { env } from '#lib/server/env.ts';
import { googleUsage } from '#lib/server/google.ts';
import { sendPush, vapidPublic } from '#lib/server/push.ts';
import { testR2 } from '#lib/server/storage.ts';
import type { Actions, PageServerLoad } from './$types';
export const load: PageServerLoad = async () => {
	await vapidPublic();
	const c = await getConfig(), [kredit, pengirim, surel] = await Promise.all([emailCredits(), pengirimSah(c.notify.emailFrom), kesehatanEmail()]);
	// Nilai rahasia tidak pernah dikirim ke browser, hanya keterangan ada atau tidak.
	return { origin: env.origin, dari: c.notify.emailFrom, driver: c.storage.driver, kredit, pengirim, surel, webhook: alamatWebhook(), foto: { n: await googleUsage(), batas: c.map.googleMonthlyLimit, nyala: c.map.googlePhotos }, ada: Object.fromEntries(await Promise.all(SECRET_KEYS.map(async (k) => [k, await secretSource(k)]))) as Record<SecretKey, 'db' | 'env' | null> };
};
export const actions: Actions = {
	simpan: async ({ request, locals }) => {
		const f = await request.formData(), set: string[] = [];
		for (const k of SECRET_KEYS) {
			if (k.startsWith('VAPID')) continue;
			const v = String(f.get(k) ?? '').trim();
			if (f.get(`hapus.${k}`) === 'on') { await setSecret(k, null); set.push(`-${k}`); }
			else if (v) { if (v.length > 2000 || /\s/.test(v)) return fail(400, { message: `${k} tidak valid. Periksa spasi yang ikut tersalin.` }); await setSecret(k, v); set.push(k); }
		}
		if (!set.length) return fail(400, { message: 'Belum ada yang diisi.' });
		await audit(locals.user!.id, 'integrasi.simpan', '', { kunci: set });
		return { ok: 'Tersimpan terenkripsi.' };
	},
	email: async ({ locals }) => {
		const u = locals.user!, site = (await getConfig()).site.name, r = await sendEmail(u.email!, `Uji email ${site}`, emailHtml('Email sudah terhubung', 'Kalau kamu membaca ini, Mailketing sudah siap dipakai.', env.origin, site), true);
		if (!r.skipped) await catat(u.id, 'uji', r);
		return r.ok ? { ok: `Email uji dikirim ke ${u.email}.` } : fail(400, { message: r.detail });
	},
	r2: async () => { const r = await testR2(); return r.ok ? { ok: `R2 siap. ${r.detail} Pilih Cloudflare R2 di Konfigurasi untuk mulai memakainya.` } : fail(400, { message: r.detail }); },
	push: async ({ locals }) => { await sendPush(locals.user!.id, { title: 'Uji notifikasi', body: 'Push sudah jalan di perangkat ini.', url: '/', tag: 'uji' }); return { ok: 'Push uji dikirim ke perangkatmu yang notifikasinya menyala.' }; }
};
