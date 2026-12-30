import type { Cookies } from '@sveltejs/kit';
import { and, eq, gt, lt } from 'drizzle-orm';
import { sha256, token } from './crypto.ts';
import { db, t } from './db/index.ts';
import type { User } from './db/schema.ts';
import { env } from './env.ts';

export const COOKIE = env.secure ? '__Host-ngubar' : 'ngubar';
const DAYS = 30;
export type Session = typeof t.sessions.$inferSelect;

export async function createSession(userId: string, cookies: Cookies, userAgent: string | null) {
	const tok = token();
	const expiresAt = new Date(Date.now() + DAYS * 864e5);
	await db.insert(t.sessions).values({ id: sha256(tok), userId, expiresAt, userAgent: userAgent?.slice(0, 200) ?? null });
	cookies.set(COOKIE, tok, { path: '/', httpOnly: true, sameSite: 'lax', secure: env.secure, expires: expiresAt });
}

export async function readSession(tok: string | undefined): Promise<{ user: User; session: Session; gantiSandi: boolean } | null> {
	if (!tok || tok.length > 100) return null;
	const [r] = await db.select({ user: t.users, session: t.sessions, ganti: t.passwords.mustChange }).from(t.sessions)
		.innerJoin(t.users, eq(t.users.id, t.sessions.userId)).leftJoin(t.passwords, eq(t.passwords.userId, t.users.id))
		.where(and(eq(t.sessions.id, sha256(tok)), gt(t.sessions.expiresAt, new Date())));
	if (!r || r.user.status === 'closed') return null;
	if (Date.now() - r.user.lastSeenAt.getTime() > 10 * 6e4) {
		await db.update(t.users).set({ lastSeenAt: new Date() }).where(eq(t.users.id, r.user.id));
		await db.update(t.sessions).set({ expiresAt: new Date(Date.now() + DAYS * 864e5) }).where(eq(t.sessions.id, r.session.id));
	}
	return { user: r.user, session: r.session, gantiSandi: r.ganti === true };
}

export async function endSession(cookies: Cookies) {
	const tok = cookies.get(COOKIE);
	if (tok) await db.delete(t.sessions).where(eq(t.sessions.id, sha256(tok)));
	cookies.delete(COOKIE, { path: '/', secure: env.secure });
}
export const endAllSessions = (userId: string) => db.delete(t.sessions).where(eq(t.sessions.userId, userId));
export const purgeSessions = () => db.delete(t.sessions).where(lt(t.sessions.expiresAt, new Date()));
