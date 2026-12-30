import { error } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { isMember } from '#lib/server/chat.ts';
import { db, t } from '#lib/server/db/index.ts';
import { readFileBy } from '#lib/server/storage.ts';
import type { RequestHandler } from './$types';
export const GET: RequestHandler = async ({ params, locals, request }) => {
	const [f] = await db.select().from(t.files).where(eq(t.files.key, params.key));
	if (!f) error(404, 'Tidak ditemukan');
	if (f.kind === 'chat') {
		const u = locals.user!;
		const member = f.invitationId && (await isMember(f.invitationId, u.id));
		// Moderator hanya bisa membuka foto dari ajakan yang dilaporkan, setelah lolos 2 langkah.
		const mod = !member && ['owner', 'moderator'].includes(u.role) && locals.session?.totpAt && f.invitationId
			&& (await db.select({ id: t.reports.id }).from(t.reports).where(eq(t.reports.invitationId, f.invitationId))).length > 0;
		if (!member && !mod) error(404, 'Tidak ditemukan');
	}
	if (f.kind === 'tempat') {
		// Foto kafe yang sudah disetujui boleh dilihat siapa saja. Yang masih ditinjau hanya oleh pengirim dan admin.
		const [p] = await db.select().from(t.placePhotos).where(eq(t.placePhotos.fileKey, f.key)), u = locals.user;
		if (p?.status !== 'approved' && !(u && (u.id === f.ownerId || u.role !== 'user'))) error(404, 'Tidak ditemukan');
	}
	const tag = `"${f.key}"`;
	const headers = { 'content-type': f.contentType, 'cache-control': 'private, max-age=86400', etag: tag, 'content-disposition': 'inline' };
	if (request.headers.get('if-none-match') === tag) return new Response(null, { status: 304, headers });
	try { return new Response(new Uint8Array(await readFileBy(f)), { headers }); }
	catch (e) { console.error('Baca foto gagal:', (e as Error).message); error(404, 'Tidak ditemukan'); }
};
