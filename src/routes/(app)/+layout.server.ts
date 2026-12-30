import { and, count, eq, isNull, sql } from 'drizzle-orm';
import { getConfig } from '#lib/server/config.ts';
import { db, t } from '#lib/server/db/index.ts';
import { activeNow, identitiesOf, toPublic, trustOf } from '#lib/server/users.ts';
import type { LayoutServerLoad } from './$types';
export const load: LayoutServerLoad = async ({ locals, depends }) => {
	depends('app:lencana');
	const c = await getConfig(), u = locals.user?.onboardedAt ? locals.user : null;
	const situs = { nama: c.site.name, donasi: c.donation.enabled };
	if (!u) return { situs, saya: null, status: null, trust: null, lencana: { notif: 0, chat: 0 } };
	const [ids, [n], unread] = await Promise.all([
		identitiesOf(u.id),
		db.select({ n: count() }).from(t.notifications).where(and(eq(t.notifications.userId, u.id), isNull(t.notifications.readAt))),
		db.execute<{ n: number }>(sql`select count(distinct m.invitation_id)::int n from participants p join invitations i on i.id = p.invitation_id
			join messages m on m.invitation_id = p.invitation_id and m.id > p.last_read_id and m.user_id is distinct from p.user_id and m.kind <> 'system'
			where p.user_id = ${u.id} and p.status = 'joined' and i.status in ('open','completed') and i.ends_at > now() - make_interval(hours => ${c.safety.chatCloseHours})`)
	]);
	const act = activeNow(u);
	return {
		situs, saya: { ...toPublic(u, ids.map((i) => i.provider)), admin: u.role !== 'user', gender: u.gender }, status: act.ok ? null : act.message, trust: trustOf(u, ids, c.account),
		lencana: { notif: n.n, chat: unread[0]?.n ?? 0 }
	};
};
