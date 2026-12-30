export type Alasan = 'nomor' | 'tautan' | 'akun' | 'uang' | 'kerja';
export const ALASAN_LABEL: Record<Alasan, string> = {
	nomor: 'Nomor HP', tautan: 'Tautan', akun: 'Akun medsos', uang: 'Uang', kerja: 'Tawaran kerja/investasi'
};

const KATA_ANGKA: Record<string, string> = {
	nol: '0', kosong: '0', satu: '1', dua: '2', tiga: '3', empat: '4', lima: '5', enam: '6', tujuh: '7', delapan: '8', sembilan: '9'
};

function adaNomor(s: string): boolean {
	const t = s.toLowerCase().replace(/\b(nol|kosong|satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan)\b/g, (w) => KATA_ANGKA[w]);
	for (const m of t.matchAll(/(?:\+|\(|\b)\d(?:[\s().\-_*]{0,3}\d){8,15}/g)) {
		const n = m[0].replace(/\D/g, '');
		if (/^(0|62|8)/.test(n) || m[0].startsWith('+')) return true;
	}
	return false;
}

/** Cari isi yang berisiko: mengajak pindah kanal, meminta uang, atau menawarkan kerja/investasi. */
export function periksaPesan(s: string): Alasan[] {
	const r: Alasan[] = [];
	if (adaNomor(s)) r.push('nomor');
	if (/(https?:\/\/|www\.|\b(wa\.me|t\.me|bit\.ly|s\.id|linktr\.ee)\b|\b[a-z0-9-]{2,}\.(com|id|net|org|me|link|xyz|co|site|shop|io|app)\b)/i.test(s)) r.push('tautan');
	if (/(^|\s)@[a-z0-9._]{3,}/i.test(s) || /\b(ig|insta(gram)?|telegram|tele|tiktok|line id|id line|twitter)\b\s*(ku|gue|saya|aku)?\s*[:=]\s*\S+/i.test(s)) r.push('akun');
	if (/\b(transfer(in)?|trf|rekening|no\.?\s?rek|gopay|ovo|shopeepay|qris|pinjam(in)?\s+(uang|duit|dana)|kirim\s+(uang|duit|pulsa)|dp\s+dulu|top\s?up|deposit)\b/i.test(s)) r.push('uang');
	if (/\b(loker|lowongan|investasi|passive income|penghasilan tambahan|downline|upline|mlm|join bisnis|peluang bisnis|trading|crypto|kripto|asuransi)\b/i.test(s)) r.push('kerja');
	return r;
}

/** Samarkan angka agar admin melihat konteks tanpa menyimpan nomornya. */
export const samarkan = (s: string) => s.replace(/\d(?=(?:\D*\d){2})/g, '•').slice(0, 160);
