import { fail, redirect } from '@sveltejs/kit';
import { asc, eq } from 'drizzle-orm';
import { getConfig } from '#lib/server/config.ts';
import { db, t } from '#lib/server/db/index.ts';
import { createInvitation, getInvitation } from '#lib/server/invitations.ts';
import { allow } from '#lib/server/ratelimit.ts';
import { passTurnstile, turnstileKey } from '#lib/server/turnstile.ts';
import { activeNow } from '#lib/server/users.ts';
import { limitsFor, TAGS } from '#lib/shared/rules.ts';
import { dariJam, jamZona, umur, zona } from '#lib/shared/time.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const u = locals.user!, c = await getConfig(), act = activeNow(u);
	const cats = (await db.select().from(t.categories).orderBy(asc(t.categories.sort))).filter((k) => k.status !== 'off' && umur(u.birthDate) >= k.minAge);
	const dari = url.searchParams.get('dari'), lama = dari ? await getInvitation(dari) : null, kafe = url.searchParams.get('kafe');
	const [p] = kafe && /^[0-9a-f-]{36}$/.test(kafe) ? await db.select().from(t.places).where(eq(t.places.id, kafe)) : [];
	const pilih = lama?.place ?? p;
	return {
		batas: limitsFor(c.invite, cats.find((k) => k.status === 'active')), tamuBawaan: c.invite.defaultGuests, kategori: cats.map((k) => ({ id: k.id, name: k.name, status: k.status })), 
		namaLengkap: u.linkedinCek === 'ditolak' ? u.fullName : null, halangan: act.ok ? null : act.message, sitekey: await turnstileKey(), peta: { style: c.map.styleUrl, pusat: c.map.cities[0] }, usul: c.map.allowSuggestions, maksHari: c.invite.maxDaysAhead,
		kafe: pilih?.status === 'active' ? { id: pilih.id, name: pilih.name, area: pilih.area, city: pilih.city, tz: pilih.tz, address: pilih.address } : null,
		awal: lama ? { audience: lama.raw.audience, guests: lama.raw.guests, description: lama.raw.description, tag: lama.raw.tag, start: jamZona(lama.raw.startsAt, lama.place.tz), end: jamZona(lama.raw.endsAt, lama.place.tz) } : null, gender: u.gender
	};
};
export const actions: Actions = {
	default: async ({ request, locals, getClientAddress }) => {
		const f = await request.formData(), s = (k: string) => String(f.get(k) ?? '').trim();
		if (!allow(`buat:${locals.user!.id}`, 15, 3600)) return fail(429, { message: 'Terlalu sering membuat ajakan. Coba lagi nanti.', errors: {} as Record<string, string>, fix: null });
		if (!(await passTurnstile(f, getClientAddress()))) return fail(400, { message: 'Pemeriksaan anti-robot belum lolos. Coba lagi.', errors: {} as Record<string, string>, fix: null });
		// Jam yang diketik adalah jam di kafenya, jadi zonanya diambil dari kafe itu.
		const id = s('kafe'), [p] = /^[0-9a-f-]{36}$/.test(id) ? await db.select({ tz: t.places.tz }).from(t.places).where(eq(t.places.id, id)) : [], z = zona(p?.tz);
		const r = await createInvitation(locals.user!, {
			placeId: id, categoryId: s('kategori'), startsAt: dariJam(s('tanggal'), s('mulai'), z), endsAt: dariJam(s('tanggal'), s('selesai'), z), audience: s('audience'), guests: Number(s('guests')),
			description: s('description'), tag: Object.hasOwn(TAGS, s('tag')) ? s('tag') : 'santai', needsApproval: f.get('setujui') === 'on', repeatWeekly: f.get('ulang') === 'on'
		}, await getConfig());
		if (!r.ok) return fail(400, { message: r.message, errors: r.errors ?? {}, fix: r.fix ?? null });
		redirect(303, `/a/${r.code}/bagikan?baru=1`);
	}
};
