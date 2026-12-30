import { and, eq, gt } from 'drizzle-orm';
import { audit } from './audit.ts';
import { db, t } from './db/index.ts';
import type { User } from './db/schema.ts';
import { cancel, leave } from './invitations.ts';
import { deleteFile } from './storage.ts';
import { deny, identitiesOf } from './users.ts';
import { disconnect } from './ws.ts';

/** Yang perlu dibereskan sebelum akun hilang: ajakan terbuka dibatalkan, pesertanya dikabari, dan berkasnya dihapus. */
export async function bereskanAkun(u: User, alasan: string) {
	const open = await db.select({ i: t.invitations, host: t.participants.isHost }).from(t.participants).innerJoin(t.invitations, eq(t.invitations.id, t.participants.invitationId)).where(and(eq(t.participants.userId, u.id), eq(t.invitations.status, 'open'), gt(t.invitations.endsAt, new Date())));
	for (const o of open) { if (o.host) await cancel(o.i, alasan); else await leave(u, o.i.code); }
	for (const f of await db.select({ key: t.files.key }).from(t.files).where(eq(t.files.ownerId, u.id))) await deleteFile(f.key).catch((e) => console.error('Hapus berkas:', e));
}
/** Hapus permanen oleh pemilik situs. Dengan `tolak`, email, nomor, Google, dan LinkedIn-nya tidak bisa mendaftar lagi. */
export async function hapusOlehAdmin(admin: string, u: User, tolak: boolean) {
	await bereskanAkun(u, 'Akun host sudah tidak aktif.');
	if (tolak) await deny(u, [...(await identitiesOf(u.id)).map((i) => `${i.provider}:${i.subject}`), ...(u.linkedin ? [`linkedin:${u.linkedin}`] : [])], 'dihapus', null);
	await db.delete(t.users).where(eq(t.users.id, u.id));
	disconnect(u.id);
	await audit(admin, 'pengguna.hapus', u.id, { tolakDaftarLagi: tolak });
}
