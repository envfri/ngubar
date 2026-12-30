import { and, eq, gt, isNull, lt, lte, sql } from 'drizzle-orm';
import { purgeSessions } from './auth.ts';
import { getConfig } from './config.ts';
import { db, t } from './db/index.ts';
import { purgeEmailLog } from './email.ts';
import { alertAreas } from './area.ts';
import { completeInvitation, memberIds, sweepWaitlist, waktu } from './invitations.ts';
import { askSafe } from './safe.ts';
import { deliver, notify } from './notify.ts';
import { boss, type Deliver } from './queue.ts';
import { migrateToR2, purgePhotos } from './storage.ts';

const step = async (name: string, f: () => Promise<unknown>) => { try { await f(); } catch (e) { console.error(`Tugas ${name} gagal:`, e); } };

/** Berjalan tiap menit. Setiap langkah aman diulang karena menandai baris yang sudah dikerjakan. */
export async function tick() {
	const c = await getConfig(), now = new Date();
	const soon = (h: number) => new Date(now.getTime() + h * 36e5);
	for (const [col, tpl, hours] of [['confirmSentAt', 'konfirmasi', c.notify.confirmHours], ['reminderSentAt', 'pengingat', c.notify.reminderHours]] as const) {
		await step(tpl, async () => {
			const due = await db.update(t.invitations).set({ [col]: now })
				.where(and(eq(t.invitations.status, 'open'), isNull(t.invitations[col]), gt(t.invitations.startsAt, now), lte(t.invitations.startsAt, soon(hours)))).returning();
			for (const i of due) {
				// Ajakan mendadak tidak perlu ditanya "jadi datang?" tepat setelah dibuat.
				if (col === 'confirmSentAt' && i.startsAt.getTime() - now.getTime() < (c.notify.reminderHours + 1) * 36e5) continue;
				const ids = await memberIds(i.id);
				if (ids.length < 2) continue;
				const [p] = await db.select().from(t.places).where(eq(t.places.id, i.placeId));
				await notify(ids, tpl, { url: `/a/${i.code}`, vars: { kafe: p.name, waktu: waktu(i, p.tz) } });
			}
		});
	}
	await step('selesai', async () => {
		const ended = await db.select().from(t.invitations).where(and(eq(t.invitations.status, 'open'), lt(t.invitations.endsAt, now))).limit(100);
		for (const i of ended) await completeInvitation(i, c);
	});
	await step('tunggu', sweepWaitlist);
	await step('area', () => alertAreas(c));
	await step('aman', () => askSafe(c));
	await step('pulih', () => db.update(t.users).set({ status: 'active', restrictedUntil: null, statusReason: null }).where(and(eq(t.users.status, 'restricted'), lt(t.users.restrictedUntil, now))));
	await step('r2', () => migrateToR2());
}
export async function daily() {
	const c = await getConfig();
	await step('foto', async () => { while ((await purgePhotos(c.storage.photoDays)) === 200); });
	await step('sesi', purgeSessions);
	await step('daftar-batal', () => db.delete(t.users).where(and(isNull(t.users.onboardedAt), eq(t.users.role, 'user'), lt(t.users.createdAt, new Date(Date.now() - 7 * 864e5)))));
	await step('tertahan', () => db.delete(t.heldMessages).where(lt(t.heldMessages.createdAt, new Date(Date.now() - 90 * 864e5))));
	await step('catatan-email', purgeEmailLog);
	await step('kotak-masuk', () => db.delete(t.notifications).where(lt(t.notifications.createdAt, new Date(Date.now() - 90 * 864e5))));
	await step('pesan', () => db.execute(sql`delete from messages m using invitations i where i.id = m.invitation_id and i.ends_at < now() - interval '90 days' and not exists (select 1 from reports r where r.invitation_id = i.id and r.status = 'open')`));
}

export async function startJobs() {
	boss.on('error', (e: unknown) => console.error('pg-boss:', e));
	await boss.start();
	for (const q of ['kirim', 'menit', 'harian']) await boss.createQueue(q);
	await boss.work<Deliver>('kirim', { batchSize: 1, localConcurrency: 4, pollingIntervalSeconds: 1, burstWhenBatchFull: true }, async ([j]) => deliver(j.data));
	await boss.work('menit', { pollingIntervalSeconds: 5 }, tick);
	await boss.work('harian', { pollingIntervalSeconds: 60 }, daily);
	await boss.schedule('menit', '* * * * *');
	await boss.schedule('harian', '17 3 * * *', {}, { tz: 'Asia/Jakarta' });
}
