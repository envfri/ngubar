import { and, desc, eq, ilike, isNotNull, or, sql } from 'drizzle-orm';
import { db, t } from '#lib/server/db/index.ts';
import { umur } from '#lib/shared/time.ts';
import { fail } from '@sveltejs/kit';
import { audit } from '#lib/server/audit.ts';
import { buatLokal } from '#lib/server/local.ts';
import { getConfig } from '#lib/server/config.ts';
import type { Actions, PageServerLoad } from './$types';
export const load: PageServerLoad = async ({ url, locals }) => {
	const q = (url.searchParams.get('q') ?? '').trim().slice(0, 80), s = url.searchParams.get('saring') ?? 'semua', hal = Math.max(1, Number(url.searchParams.get('hal')) || 1), d = q.replace(/\D/g, '').replace(/^(62|0)/, '');
	const rows = await db.select({ u: t.users, li: sql<boolean>`exists(select 1 from identities i where i.user_id = users.id and i.provider = 'linkedin')`, go: sql<boolean>`exists(select 1 from identities i where i.user_id = users.id and i.provider = 'google')`, lap: sql<number>`(select count(*)::int from reports r where r.reported_id = users.id and r.status <> 'dismissed')` }).from(t.users)
		.where(and(isNotNull(t.users.onboardedAt), q ? or(ilike(t.users.fullName, `%${q}%`), ilike(t.users.email, `%${q}%`), d.length >= 5 ? ilike(t.users.phone, `%${d}%`) : undefined) : undefined,
			s === 'nama' ? eq(t.users.nameMatch, 'mismatch') : s === 'masalah' ? or(eq(t.users.hidden, true), sql`${t.users.status} <> 'active'`) : undefined)).orderBy(desc(t.users.onboardedAt)).limit(51).offset((hal - 1) * 50);
	return { bolehBuat: locals.user!.role === 'owner' && (await getConfig()).account.localLogin, q, s, hal, lanjut: rows.length > 50, rows: rows.slice(0, 50).map(({ u, li, go, lap }) => ({ go, id: u.id, nama: u.fullName, email: u.email, umur: umur(u.birthDate), status: u.status, hidden: u.hidden, match: u.nameMatch, li, lap, at: u.onboardedAt!, seen: u.lastSeenAt, role: u.role })) };
};
export const actions: Actions = {
	buat: async ({ request, locals }) => {
		if (locals.user!.role !== 'owner') return fail(403, { salah: 'Hanya pemilik yang bisa membuat akun.' });
		const f = await request.formData(), nama = String(f.get('nama') ?? '').trim().slice(0, 80), email = String(f.get('email') ?? '').trim().toLowerCase();
		if (nama.length < 3 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return fail(400, { salah: 'Isi nama dan email yang benar.' });
		const r = await buatLokal(email, nama);
		if (!r.ok) return fail(400, { salah: r.message });
		await audit(locals.user!.id, r.baru ? 'akun.lokal-dibuat' : 'akun.lokal-disetel-ulang', r.id);
		return { akun: { email, sandi: r.sandi, baru: r.baru } };
	}
};
