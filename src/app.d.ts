import type { Session } from '#lib/server/auth.ts';
import type { User } from '#lib/server/db/schema.ts';
declare global {
	namespace App {
		interface Locals {
			user: User | null;
			session: Session | null;
		}
	}
}
export {};
