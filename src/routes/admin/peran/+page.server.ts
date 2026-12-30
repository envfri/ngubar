import { fail } from '@sveltejs/kit';
import { and, count, eq, isNotNull, ne, sql } from 'drizzle-orm';
import { audit } from '#lib/server/audit.ts';
import { db, t } from '#lib/server/db/index.ts';
import type { Role } from '#lib/server/db/schema.ts';
import type { Actions, PageServerLoad } from './$types';
export const load: PageServerLoad = async ({ locals }) => ({ aku: locals.user!.id, a: (await db.select().from(t.users).where(ne(t.users.role, 'user'))).map((u) => ({ id: u.id, nama: u.fullName, email: u.email, role: u.role, dua: !!u.totpSecret, seen: u.lastSeenAt })) });
export const actions: Actions = {
	atur: async ({ request, locals }) => {
		const f = await request.formData(), email = String(f.get('email') ?? '').trim().toLowerCase(), role = String(f.get('role')) as Role;
		if (!['user', 'moderator', 'content', 'owner'].includes(role)) return fail(400, { message: 'Peran tidak dikenal.' });
		const [u] = await db.select().from(t.users).where(and(sql`lower(${t.users.email}) = ${email}`, isNotNull(t.users.onboardedAt)));
		if (!u) return fail(400, { message: 'Belum ada akun dengan email itu. Minta orangnya mendaftar dulu.' });
		if (role !== 'user' && !u.emailVerified) return fail(400, { message: 'Email akun ini belum terverifikasi oleh Google atau LinkedIn.' });
		if (u.role === 'owner' && role !== 'owner') { const [{ n }] = await db.select({ n: count() }).from(t.users).where(eq(t.users.role, 'owner')); if (n <= 1) return fail(400, { message: 'Harus ada minimal satu pemilik.' }); }
		await db.update(t.users).set({ role }).where(eq(t.users.id, u.id));
		await db.update(t.sessions).set({ totpAt: null }).where(eq(t.sessions.userId, u.id));
		await audit(locals.user!.id, 'peran.atur', u.id, { dari: u.role, ke: role });
		return { ok: `${u.fullName}: peran tersimpan.` };
	},
	reset2fa: async ({ request, locals }) => {
		const id = String((await request.formData()).get('id'));
		if (id === locals.user!.id) return fail(400, { message: 'Untuk akunmu sendiri, pakai perintah di server (lihat README).' });
		await db.update(t.users).set({ totpSecret: null, totpLastStep: 0 }).where(eq(t.users.id, id)); await db.update(t.sessions).set({ totpAt: null }).where(eq(t.sessions.userId, id)); await audit(locals.user!.id, 'peran.reset-2fa', id);
		return { ok: 'Dua langkah direset. Orangnya memindai kode baru saat masuk lagi.' };
	}
};
