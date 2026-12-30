import { db, t } from './db/index.ts';

/** Teks bawaan notifikasi. Admin bisa menimpanya. Variabel ditulis {nama}. */
export const TEMPLATES = {
	gabung: { label: 'Ada yang gabung', email: true, title: '{orang} gabung ajakanmu', body: '{orang} ikut ngopi di {kafe}, {waktu}. Chat sudah terbuka.' },
	minta: { label: 'Ada yang minta gabung', email: true, title: '{orang} mau gabung', body: 'Setujui atau tolak untuk ajakan di {kafe}, {waktu}.' },
	disetujui: { label: 'Permintaan disetujui', email: true, title: 'Kamu diterima gabung', body: 'Ngopi di {kafe}, {waktu}. Chat sudah terbuka.' },
	ditolak: { label: 'Permintaan ditolak', email: false, title: 'Belum jodoh kali ini', body: 'Host memilih peserta lain untuk {kafe}, {waktu}. Masih banyak ajakan lain di peta.' },
	keluar: { label: 'Peserta batal datang', email: true, title: '{orang} batal datang', body: 'Tempatnya terbuka lagi untuk ajakan di {kafe}, {waktu}.' },
	batal: { label: 'Ajakan dibatalkan', email: true, title: 'Ajakan dibatalkan', body: 'Ngopi di {kafe}, {waktu} tidak jadi. {alasan}' },
	konfirmasi: { label: 'Minta konfirmasi hadir', email: true, title: 'Jadi datang ke {kafe}?', body: 'Ajakannya {waktu}. Buka dan tekan "Jadi datang" supaya yang lain tenang.' },
	pengingat: { label: 'Pengingat sebelum mulai', email: true, title: 'Sebentar lagi ngopi di {kafe}', body: 'Mulai {waktu}. Ketemu di tempat umum, ya.' },
	pesan: { label: 'Pesan chat baru', email: false, title: '{orang} · {kafe}', body: '{isi}' },
	selesai: { label: 'Ajakan selesai', email: false, title: 'Gimana ngopinya?', body: 'Catat siapa yang datang di {kafe}, lalu ajak ngopi lagi kalau cocok.' },
	'linkedin-ok': { label: 'LinkedIn disetujui', email: false, title: 'LinkedIn-mu sudah dicek', body: 'Profilmu sekarang bertanda LinkedIn dicek.' },
	'linkedin-tolak': { label: 'LinkedIn ditolak', email: true, title: 'LinkedIn-mu perlu diperbaiki', body: '{alasan}. Kirim ulang data yang benar di halaman Akun supaya bisa ngopi bareng lagi.' },
	'admin-linkedin': { label: 'Untuk moderator: LinkedIn menunggu dicek', email: false, title: 'Ada LinkedIn yang perlu dicek', body: 'Buka antreannya di admin.' },
	sanksi: { label: 'Tindakan pada akun', email: true, title: '{tindakan}', body: '{alasan}' },
	kafe: { label: 'Usulan kafe disetujui', email: false, title: '{kafe} sudah ada di peta', body: 'Usulanmu disetujui. Kamu bisa membuat ajakan di sana.' },
	area: { label: 'Kabari aku: ajakan baru di area', email: false, title: 'Ajakan baru di {area}', body: '{orang} ngopi di {kafe}, {waktu}. Gabung sebelum penuh.' },
	'tempat-kosong': { label: 'Daftar tunggu: tempat terbuka', email: true, title: 'Tempatnya terbuka untukmu', body: 'Ada yang batal di {kafe}, {waktu}. Ambil sebelum pukul {batas}.' },
	'tunggu-lewat': { label: 'Daftar tunggu: tawaran lewat', email: false, title: 'Tawarannya sudah lewat', body: 'Tempat di {kafe}, {waktu} ditawarkan ke orang berikutnya.' },
	pulang: { label: 'Sudah pulang aman?', email: false, title: 'Sudah pulang aman?', body: 'Dari ngopi di {kafe}. Jawab sekali ketuk.' },
	'admin-aman': { label: 'Untuk moderator: ada yang butuh bantuan', email: true, title: 'Butuh bantuan: {orang}', body: '{orang} menjawab belum aman setelah ngopi di {kafe}. Segera hubungi.' },
	'foto-kafe': { label: 'Foto kafe disetujui', email: false, title: 'Fotomu tampil di {kafe}', body: 'Terima kasih! Orang lain sekarang bisa melihat tempatnya sebelum datang.' },
	'admin-email': { label: 'Untuk pemilik: email bermasalah', email: false, title: 'Email tidak terkirim', body: '{sebab}. Email ditahan dan dicoba lagi tiap 15 menit.' },
	admin: { label: 'Untuk moderator: laporan baru', email: true, title: 'Laporan baru: {kategori}', body: '{orang} dilaporkan. Buka antrean moderasi.' }
} as const;
export type TemplateType = keyof typeof TEMPLATES;

export const isi = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '').replace(/\s{2,}/g, ' ').trim();

let cache: { at: number; map: Map<string, { title: string; body: string }> } | null = null;
export async function template(type: TemplateType) {
	if (!cache || Date.now() - cache.at > 15000)
		cache = { at: Date.now(), map: new Map((await db.select().from(t.templates)).map((r) => [r.type, r])) };
	return cache.map.get(type) ?? TEMPLATES[type];
}
export const clearTemplateCache = () => { cache = null; };
