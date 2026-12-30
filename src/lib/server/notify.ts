import { inArray } from 'drizzle-orm';
import { getConfig } from './config.ts';
import { db, t } from './db/index.ts';
import { env } from './env.ts';
import { emailHtml, sendEmail } from './email.ts';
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
		db.select({ id: t.users.id, status: t.users.status, push: t.users.pushOn, email: t.users.emailOn }).from(t.users).where(inArray(t.users.id, ids))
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
		const [u] = await db.select({ email: t.users.email }).from(t.users).where(inArray(t.users.id, [j.userId]));
		if (!u?.email) return;
		const site = (await getConfig()).site.name;
		const r = await sendEmail(u.email, j.title, emailHtml(j.title, j.body, env.origin + j.url, site));
		if (!r.ok && !r.skipped) {
			console.error('Email gagal:', r.detail);
			if (r.retry) throw new Error(r.detail);
		}
	}
}
