import { and, eq, gt, inArray, sql } from 'drizzle-orm';
import { getConfig } from './config.ts';
import { db, t } from './db/index.ts';
import { env } from './env.ts';
import { catat, emailHtml, sendEmail, tautanBerhenti } from './email.ts';
import { sendPush } from './push.ts';
import { enqueue, type Deliver } from './queue.ts';
import { isi, template, TEMPLATES, type TemplateType } from './templates.ts';
import { emit } from './ws.ts';

type Opts = { url: string; vars: Record<string, string>; inbox?: boolean };
export async function notify(userIds: string[], type: TemplateType, { url, vars, inbox = true }: Opts) {
	const ids = [...new Set(userIds)];
	if (!ids.length) return;
	const [tpl, c, us] = await Promise.all([
		template(type), getConfig(),
		db.select({ id: t.users.id, status: t.users.status, push: t.users.pushOn, email: sql<boolean>`${t.users.emailOn} and ${t.users.emailMental} is null` }).from(t.users).where(inArray(t.users.id, ids))
	]);
	const title = isi(tpl.title, vars), body = isi(tpl.body, vars);
	const live = us.filter((u) => u.status !== 'closed');
	if (inbox && live.length) await db.insert(t.notifications).values(live.map((u) => ({ userId: u.id, type, title, body, url })));
	if (inbox) emit(live.map((u) => u.id), { type: 'notif', title, body, url });
	for (const u of live) {
		const push = c.notify.push && u.push, email = c.notify.email && u.email && TEMPLATES[type].email;
		if (push || email) await enqueue({ userId: u.id, type, title, body, url, push, email });
	}
}

/** Dijalankan pekerja antrean. Push dan email dikirim terpisah supaya percobaan ulang email tidak menggandakan push. */
export async function deliver(j: Deliver) {
	if (j.push) {
		await sendPush(j.userId, { title: j.title, body: j.body, url: j.url, tag: `${j.type}:${j.url}` });
		if (j.email) return enqueue({ ...j, push: false });
	}
	if (j.email) {
		const [u] = await db.select({ email: t.users.email, on: t.users.emailOn, mental: t.users.emailMental }).from(t.users).where(eq(t.users.id, j.userId));
		// Diperiksa lagi di sini, karena bisa berubah selama menunggu di antrean.
		if (!u?.email || !u.on || u.mental) return;
		const { site } = await getConfig(), r = await sendEmail(u.email, j.title, emailHtml(j.title, j.body, env.origin + j.url, site.name, { berhenti: tautanBerhenti(j.userId), kontak: site.contactEmail }));
		if (r.skipped) return;
		if (r.ok) return void (await catat(j.userId, j.type, r));
		const at = j.at ?? Date.now(), coba = (j.coba ?? 0) + 1;
		// Gangguan sesaat: 30 detik, 1, 2, lalu 4 menit.
		if (r.retry && coba <= 4) return enqueue({ ...j, push: false, at, coba }, 15 * 2 ** coba);
		// Akun Mailketing bermasalah: simpan dan coba lagi tiap 15 menit, paling lama 3 jam. Setelah itu kabarnya sudah basi.
		if (r.akun && !r.detail.startsWith('Terlalu sering')) await kabariPemilik(r.detail);
		if (r.akun && Date.now() - at < 3 * 36e5) return enqueue({ ...j, push: false, at }, 900);
		console.error('Email gagal:', r.detail);
		await catat(j.userId, j.type, r);
	}
}
let terakhir = 0;
/** Sekali per 12 jam, lewat aplikasi dan push saja, karena emailnya sendiri sedang bermasalah. */
async function kabariPemilik(detail: string) {
	if (Date.now() - terakhir < 12 * 36e5) return;
	terakhir = Date.now();
	const [baru] = await db.select({ id: t.notifications.id }).from(t.notifications).where(and(eq(t.notifications.type, 'admin-email'), gt(t.notifications.createdAt, new Date(Date.now() - 12 * 36e5)))).limit(1);
	if (!baru) await notify((await db.select({ id: t.users.id }).from(t.users).where(eq(t.users.role, 'owner'))).map((o) => o.id), 'admin-email', { url: '/admin/integrasi', vars: { sebab: detail } });
}
