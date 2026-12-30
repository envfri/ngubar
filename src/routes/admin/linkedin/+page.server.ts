import { fail } from '@sveltejs/kit';
import { daftarLinkedin, putuskanLinkedin } from '#lib/server/linkedin.ts';
import { avatarUrl } from '#lib/server/users.ts';
import { miripNama, urlLinkedin } from '#lib/shared/linkedin.ts';
import { umur } from '#lib/shared/time.ts';
import type { Actions, PageServerLoad } from './$types';
const S = ['tunggu', 'disetujui', 'ditolak'] as const;
export const load: PageServerLoad = async ({ url }) => {
	const s = S.find((x) => x === url.searchParams.get('s')) ?? 'tunggu';
	return { s, rows: (await daftarLinkedin(s)).map(({ u, google }) => ({ id: u.id, nama: u.fullName, google, umur: umur(u.birthDate), foto: avatarUrl(u.avatarKey), linkedin: u.linkedin!, url: urlLinkedin(u.linkedin!), mirip: miripNama(u.fullName, u.linkedin!), at: u.linkedinAt ?? u.createdAt, alasan: u.linkedinAlasan, tolak: u.linkedinTolak })) };
};
export const actions: Actions = {
	putuskan: async ({ request, locals }) => {
		const f = await request.formData(), s = (k: string) => String(f.get(k) ?? '').trim(), tolak = f.get('ok') !== '1', alasan = (s('lain') || s('alasan')).slice(0, 200);
		if (!/^[0-9a-f-]{36}$/.test(s('id'))) return fail(400, { message: 'Tidak ditemukan.' });
		if (tolak && alasan.length < 5) return fail(400, { message: 'Pilih atau tulis alasannya.' });
		if (!(await putuskanLinkedin(locals.user!.id, s('id'), { linkedin: s('linkedin'), nama: String(f.get('nama') ?? '') }, tolak ? alasan : null))) return fail(409, { message: 'Datanya baru saja berubah atau sudah diputuskan. Muat ulang halaman.' });
		return { ok: tolak ? `${s('nama')} ditolak dan diminta mengirim ulang.` : `${s('nama')} disetujui.` };
	}
};
