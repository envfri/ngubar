import { json } from '@sveltejs/kit';
import { db, t } from '#lib/server/db/index.ts';
import { getInvitation, participantsOf } from '#lib/server/invitations.ts';
import { report } from '#lib/server/moderation.ts';
import { allow } from '#lib/server/ratelimit.ts';
import type { RequestHandler } from './$types';
export const POST: RequestHandler = async ({ request, locals }) => {
	const u = locals.user!;
	if (!allow(`lapor:${u.id}`, 10, 3600)) return json({ ok: false, message: 'Terlalu banyak laporan dalam satu jam. Hubungi admin lewat email.' }, { status: 429 });
	const b = (await request.json().catch(() => ({}))) as Record<string, unknown>, id = String(b.userId ?? '');
	if (!/^[0-9a-f-]{36}$/.test(id)) return json({ ok: false, message: 'Orang ini tidak ditemukan.' }, { status: 400 });
	// Ajakan hanya dilampirkan bila terlapor memang ada di dalamnya, karena lampiran membuka isi chat untuk moderator.
	const inv = typeof b.kode === 'string' ? await getInvitation(b.kode) : null;
	const ok = inv && (await participantsOf(inv.raw.id)).some((p) => p.userId === id);
	const r = await report(u, id, String(b.kategori ?? ''), String(b.detail ?? ''), ok ? inv.raw.id : null);
	if (r.ok && b.blokir === true) await db.insert(t.blocks).values({ blockerId: u.id, blockedId: id }).onConflictDoNothing();
	return json(r, { status: r.ok ? 200 : 400 });
};
