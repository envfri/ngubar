import { namaToken } from './names.ts';
/** Terima username atau tautan profil: "budi-santoso", "@budi-santoso", "https://www.linkedin.com/in/budi-santoso/?x=1". */
export function bacaLinkedin(s: string): string | null {
	let v = s.trim();
	const m = v.match(/linkedin\.com\/in\/([^/?#\s]+)/i);
	if (m) v = m[1]; else if (/[/:]/.test(v)) return null;
	try { v = decodeURIComponent(v); } catch { return null; }
	v = v.replace(/^@/, '').normalize('NFC').toLowerCase();
	return /^[\p{L}\p{N}-]{3,100}$/u.test(v) ? v : null;
}
export const urlLinkedin = (u: string) => `https://www.linkedin.com/in/${encodeURIComponent(u)}/`;
/** Apakah username-nya mirip dengan nama. Petunjuk untuk admin, bukan bukti pemilik. */
export function miripNama(nama: string, username: string): boolean {
	const u = username.normalize('NFKD').toLowerCase().replace(/[^a-z]/g, ''), kata = [...namaToken(nama), ...nama.toLowerCase().split(/[^a-z]+/)].filter((k) => k.length >= 3);
	return kata.some((k) => u.includes(k));
}
