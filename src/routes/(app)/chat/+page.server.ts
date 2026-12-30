import { getConfig } from '#lib/server/config.ts';
import { ruangChat } from '#lib/server/ruang.ts';
import type { PageServerLoad } from './$types';
export const load: PageServerLoad = async ({ locals }) => ({ ruang: await ruangChat(locals.user!.id, await getConfig()) });
