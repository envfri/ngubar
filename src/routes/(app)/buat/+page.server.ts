import { fail, redirect } from '@sveltejs/kit';
import { asc, eq } from 'drizzle-orm';
import { getConfig } from '#lib/server/config.ts';
import { db, t } from '#lib/server/db/index.ts';
import { createInvitation, getInvitation } from '#lib/server/invitations.ts';
import { allow } from '#lib/server/ratelimit.ts';
import { passTurnstile, turnstileKey } from '#lib/server/turnstile.ts';
import { activeNow, identitiesOf, trustOf } from '#lib/server/users.ts';
import { limitsFor, TAGS } from '#lib/shared/rules.ts';
import { fromWib, umur, wibDate, wibTime } from '#lib/shared/time.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const u = locals.user!, c = await getConfig(), act = activeNow(u);
	const cats = (await db.select().from(t.categories).orderBy(asc(t.categories.sort))).filter((k) => k.status !== 'off' && umur(u.birthDate) >= k.minAge);
	const dari = url.searchParams.get('dari'), lama = dari ? await getInvitation(dari) : null, kafe = url.searchParams.get('kafe');
	const [p] = kafe && /^[0-9a-f-]{36}$/.test(kafe) ? await db.select().from(t.places).where(eq(t.places.id, kafe)) : [];
	const pilih = lama?.place ?? p;
	return {
		batas: limitsFor(c.invite, cats.find((k) => k.status === 'active')), tamuBawaan: c.invite.defaultGuests, kategori: cats.map((k) => ({ id: k.id, name: k.name, status: k.status })), trust: trustOf(u, await identitiesOf(u.id), c.account),
		halangan: act.ok ? null : act.message, sitekey: await turnstileKey(), peta: { style: c.map.styleUrl, kota: c.map.cities }, usul: c.map.allowSuggestions, hariIni: wibDate(new Date()), maks: wibDate(Date.now() + c.invite.maxDaysAhead * 864e5),
		kafe: pilih?.status === 'active' ? { id: pilih.id, name: pilih.name, area: pilih.area, city: pilih.city, address: pilih.address } : null,
		awal: lama ? { audience: lama.raw.audience, guests: lama.raw.guests, description: lama.raw.description, tag: lama.raw.tag, start: wibTime(lama.raw.startsAt), end: wibTime(lama.raw.endsAt) } : null, gender: u.gender
	};
};
export const actions: Actions = {
	default: async ({ request, locals, getClientAddress }) => {
		const f = await request.formData(), s = (k: string) => String(f.get(k) ?? '').trim();
		if (!allow(`buat:${locals.user!.id}`, 15, 3600)) return fail(429, { message: 'Terlalu sering membuat ajakan. Coba lagi nanti.', errors: {} as Record<string, string>, fix: null });
		if (!(await passTurnstile(f, getClientAddress()))) return fail(400, { message: 'Pemeriksaan anti-robot belum lolos. Coba lagi.', errors: {} as Record<string, string>, fix: null });
		const r = await createInvitation(locals.user!, {
			placeId: s('kafe'), categoryId: s('kategori'), startsAt: fromWib(s('tanggal'), s('mulai')), endsAt: fromWib(s('tanggal'), s('selesai')), audience: s('audience'), guests: Number(s('guests')),
			description: s('description'), tag: Object.hasOwn(TAGS, s('tag')) ? s('tag') : 'santai', needsApproval: f.get('setujui') === 'on', repeatWeekly: f.get('ulang') === 'on'
		}, await getConfig());
		if (!r.ok) return fail(400, { message: r.message, errors: r.errors ?? {}, fix: r.fix ?? null });
		redirect(303, `/a/${r.code}/bagikan?baru=1`);
	}
};
