import { bacaLinkedin, miripNama } from '../src/lib/shared/linkedin.ts';
import { baris, lebar } from '../src/lib/shared/teks.ts';
import { describe, expect, it } from 'vitest';
import { stempel, tingkat } from '../src/lib/shared/stempel.ts';
import { namaCocok, namaPublik, inisial } from '../src/lib/shared/names.ts';
import { periksaPesan, samarkan } from '../src/lib/shared/filter.ts';
import { alamatRingkas, cekAjakan, limitsFor, normalNomor, teksJarak } from '../src/lib/shared/rules.ts';
import { configSchema, defaultConfig } from '../src/lib/shared/config.ts';
import { dariJam, fromWib, rentang, umur, wibTime, hariRelatif } from '../src/lib/shared/time.ts';
import { markdown } from '../src/lib/shared/md.ts';

describe('alamat ringkas', () => {
	const f = (address: string, area = 'Tebet', city = 'Jakarta Selatan') => alamatRingkas({ address, area, city });
	it('membuang RT/RW, kode pos, dan wilayah ganda', () => {
		expect(f('Jl. KH Abdullah Syafei No.17 15, RT.13/RW.5, Bukit Duri, Kec. Tebet, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12840')).toBe('Jl. KH Abdullah Syafei No.17 15, Bukit Duri, Tebet, Jakarta Selatan');
		expect(f('Jl. MT Haryono No.11')).toBe('Jl. MT Haryono No.11, Tebet, Jakarta Selatan'); expect(f('')).toBe('Tebet, Jakarta Selatan'); expect(f('Jl. Riau No. 5, Kota Bandung, Jawa Barat 40115', 'Kota Bandung', 'Kota Bandung')).toBe('Jl. Riau No. 5, Kota Bandung');
	});
});
describe('pencocokan nama', () => {
	it.each([
		['Raka Surya', 'raka surya'], ['Dr. Sari Anindya, S.Psi', 'Sari Anindya'], ['Muhammad Rizky', 'M. Rizky'],
		['Budi Santoso S.Kom', 'Budi Santoso'], ['Sari A.', 'Sari Anindya'], ['Pratama Raka', 'Raka Pratama'],
		['Raka Surya Pratama', 'Raka Pratama'], ['José Silva', 'Jose Silva'], ['Suharto', 'Suharto']
	])('%s = %s', (a, b) => expect(namaCocok(a, b)).toBe(true));
	it.each([
		['Raka Surya', 'Bima Aditya'], ['Sari', 'Sari Anindya'], ['Raka Surya', 'Raka Wijaya'], ['', 'Raka'], ['R. S.', 'Raka Surya'], ['Dewi Lestari', 'Dewi Kusuma Wardani']
	])('%s ≠ %s', (a, b) => expect(namaCocok(a, b)).toBe(false));
	it('nama publik', () => { expect(namaPublik('raka surya pratama')).toBe('Raka P.'); expect(inisial('Suharto')).toBe('S'); });
});

describe('filter pesan', () => {
	it.each([
		['WA aku 0812-3456-7890', 'nomor'], ['+62 812 3456 789', 'nomor'], ['nol delapan satu dua 3456 7890', 'nomor'],
		['cek https://contoh.com', 'tautan'], ['wa.me/628', 'tautan'], ['ig: rakasurya', 'akun'], ['follow @rakasurya', 'akun'],
		['bisa transfer dulu?', 'uang'], ['ada peluang bisnis nih', 'kerja']
	])('%s → %s', (s, r) => expect(periksaPesan(s)).toContain(r));
	it.each(['Aku telat 10 menit ya', 'Meja nomor 12, lantai 2', 'Dana kantor cair hari ini', 'Jam 14.00-15.00 tanggal 30/12/2026', 'Oke, sampai ketemu!', 'Aku naik MRT, turun di Blok M'])('aman: %s', (s) => expect(periksaPesan(s)).toEqual([]));
	it('menyamarkan nomor', () => expect(samarkan('WA 081234567890')).toBe('WA ••••••••••90'));
});

describe('aturan ajakan', () => {
	const now = fromWib('2027-01-10', '09:00')!;
	const l = limitsFor(defaultConfig().invite);
	const ok = { startsAt: fromWib('2027-01-10', '14:00'), endsAt: fromWib('2027-01-10', '15:00'), audience: 'bebas', guests: 1, description: 'Temenin ngopi santai.', tag: 'santai' };
	it('menerima contoh awal', () => expect(cekAjakan(ok, l, 'cowok', now)).toEqual({}));
	it.each([
		[{ startsAt: fromWib('2027-01-10', '08:00') }, 'time'], [{ endsAt: fromWib('2027-01-10', '18:00') }, 'time'], [{ endsAt: fromWib('2027-01-10', '14:10') }, 'time'],
		[{ startsAt: fromWib('2027-01-10', '20:30'), endsAt: fromWib('2027-01-10', '21:30') }, 'time'], [{ startsAt: fromWib('2027-03-10', '14:00'), endsAt: fromWib('2027-03-10', '15:00') }, 'time'],
		[{ startsAt: null }, 'time'], [{ guests: 0 }, 'guests'], [{ guests: 6 }, 'guests'], [{ guests: 1.5 }, 'guests'], [{ audience: 'x' }, 'audience'],
		[{ description: 'WA 081234567890' }, 'description'], [{ description: 'a'.repeat(141) }, 'description'], [{ tag: 'toString' }, 'tag'], [{ tag: 'zzz' }, 'tag']
	])('%o', (p, k) => { const e = cekAjakan({ ...ok, ...p } as typeof ok, l, 'cowok', now); if (k) expect(e).toHaveProperty(k); });
	it('gender host', () => {
		const e = (g: string | null, s: boolean) => cekAjakan({ ...ok, audience: 'cewek' }, { ...l, sameGenderOnly: s }, g, now);
		expect(e('cowok', true)).toHaveProperty('audience'); expect(e('cewek', true)).toEqual({}); expect(e('cowok', false)).toEqual({});
	});
	it('kategori hanya mempersempit', () => {
		const k = limitsFor(defaultConfig().invite, { maxGuests: 10, maxHours: 2, earliest: '06:00', latest: '20:00' });
		expect([k.maxGuests, k.maxHours, k.earliest, k.latest]).toEqual([5, 2, '07:00', '20:00']);
	});
	it('nomor HP', () => { expect(normalNomor('0812-3456-7890')).toBe('+6281234567890'); expect(normalNomor('62812 3456 789')).toBe('+628123456789'); expect(normalNomor('021555')).toBeNull(); expect(normalNomor('+6591234567')).toBe('+6591234567'); });
	it('jarak', () => { expect(teksJarak(1.234)).toBe('1,2 km'); expect(teksJarak(0.42)).toBe('400 m'); });
});

describe('waktu WIB', () => {
	it('bolak-balik', () => { const d = fromWib('2026-12-30', '14:00')!; expect(d.toISOString()).toBe('2026-12-30T07:00:00.000Z'); expect(wibTime(d)).toBe('14:00'); });
	it('menolak tanggal palsu', () => { expect(fromWib('2026-02-31', '10:00')).toBeNull(); expect(fromWib('2026-01-01', '25:00')).toBeNull(); });
	it('umur tepat di hari ulang tahun', () => { const n = fromWib('2026-12-30', '00:30')!; expect(umur('2008-12-30', n)).toBe(18); expect(umur('2008-12-31', n)).toBe(17); });
	it('relatif', () => { const n = fromWib('2026-12-30', '23:30')!; expect(hariRelatif(fromWib('2026-12-31', '08:00')!, 'WIB', n)).toBe('Besok'); });
	it('memakai zona kafenya', () => {
		const d = dariJam('2026-12-30', '19:00', 'WITA')!; expect(d.toISOString()).toBe('2026-12-30T11:00:00.000Z'); expect(rentang(d, dariJam('2026-12-30', '20:00', 'WITA')!, 'WITA')).toBe('19.00–20.00 WITA'); expect(dariJam('2026-12-30', '19:00', 'WIT')!.toISOString()).toBe('2026-12-30T10:00:00.000Z');
		const n = fromWib('2026-12-30', '22:30')!; expect(hariRelatif(dariJam('2026-12-31', '08:00', 'WIT')!, 'WIT', n)).toBe('Hari ini');
	});
});

describe('konfigurasi', () => {
	it('bawaan sesuai keputusan', () => { const c = defaultConfig(); expect(c.invite.defaultGuests).toBe(1); expect(c.storage.driver).toBe('local'); expect(c.account.requireLinkedin).toBe(true); });
	it('usia tidak bisa di bawah 18', () => expect(configSchema.safeParse({ account: { minAge: 17 } }).success).toBe(false));
	it('menolak kombinasi tidak masuk akal', () => { expect(configSchema.safeParse({ invite: { defaultGuests: 4, maxGuests: 3 } }).success).toBe(false); expect(configSchema.safeParse({ map: { styleUrl: 'https://jahat.example/x' } }).success).toBe(false); });
});

describe('markdown', () => {
	it('aman dari HTML', () => expect(markdown('# A\n\n<script>x</script> **b** [c](javascript:x) [d](/aturan)')).toBe('<h2>A</h2>\n<p>&lt;script&gt;x&lt;/script&gt; <strong>b</strong> [c](javascript:x) <a href="/aturan">d</a></p>'));
});

describe('stempel paspor', () => {
	const c = { place: 'Kopi Uji - Cabang Tebet', area: 'Tebet', last: '2026-12-30T10:00:00Z', n: 2 };
	it('tetap sama untuk kafe yang sama dan memakai nama tanpa cabang', () => { expect(stempel(c)).toBe(stempel({ ...c })); expect(stempel(c)).toContain('KOPI UJI'); expect(stempel(c)).not.toContain('CABANG'); expect(stempel(c)).toContain('30 DES 2026 · 2×'); });
	it('nama kafe tidak bisa menyisipkan HTML', () => { const s = stempel({ ...c, place: '<img src=x>', area: '"><script>' }); expect(s).not.toMatch(/<img|<script/i); });
	it('nama panjang dipotong tanpa menyisakan baris kosong', () => { for (const x of ['FORE COFFEE CIPETERAYASELATANJAKARTA', 'KOPI KENANGAN RUKO TEBET BARAT DALAM RAYA']) { const b = baris(x, 19, 158, 2); expect(b.length).toBe(2); expect(b[1].length).toBeGreaterThan(4); expect(b[1].endsWith('…')).toBe(true); expect(lebar(b[1], 19)).toBeLessThanOrEqual(158); } });
	it('tingkat naik sesuai jumlah kafe', () => { expect(tingkat(0).kini).toBeNull(); expect(tingkat(1).kini?.nama).toBe('Tamu pertama'); expect(tingkat(4).nanti?.n).toBe(5); expect(tingkat(99).nanti).toBeNull(); });
});

describe('username LinkedIn', () => {
	it.each([['anesyafri', 'anesyafri'], [' @AnesYafri ', 'anesyafri'], ['https://www.linkedin.com/in/anesyafri/', 'anesyafri'], ['id.linkedin.com/in/anes-yafri-12?utm=x', 'anes-yafri-12'], ['https://linkedin.com/in/jos%C3%A9', 'josé']])('%s -> %s', (a, b) => expect(bacaLinkedin(a)).toBe(b));
	it.each(['', 'ab', 'https://linkedin.com/company/ngubar', 'https://jahat.example/in/x', 'javascript:alert(1)', 'dua kata', '<script>', 'x%E0%A4%A'])('menolak %s', (a) => expect(bacaLinkedin(a)).toBeNull());
	it('petunjuk kemiripan nama', () => { expect(miripNama('Anes Yafri', 'anesyafri')).toBe(true); expect(miripNama('Muhammad Rizky', 'rizky-99')).toBe(true); expect(miripNama('Anes Yafri', 'kopisusu')).toBe(false); });
});
