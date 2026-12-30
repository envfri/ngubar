// Seluruh jam di NGUBAR memakai WIB. Kota di luar WIB belum dibuka.
export const TZ = 'Asia/Jakarta';
const OFFSET = '+07:00';

const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('id-ID', { timeZone: TZ, ...o });
const fDay = f({ weekday: 'long', day: 'numeric', month: 'short' });
const fFull = f({ weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });
const fMonth = f({ month: 'short', year: 'numeric' });
const fParts = new Intl.DateTimeFormat('en-CA', {
	timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});

type D = Date | string | number;
const d = (x: D) => (x instanceof Date ? x : new Date(x));

function parts(x: D) {
	const p = Object.fromEntries(fParts.formatToParts(d(x)).map((v) => [v.type, v.value]));
	return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}
export const wibDate = (x: D) => parts(x).date;
export const wibTime = (x: D) => parts(x).time;
export const jam = (x: D) => wibTime(x).replace(':', '.');
export const rentang = (a: D, b: D) => `${jam(a)}–${jam(b)}`;
export const hari = (x: D) => fDay.format(d(x));
export const hariLengkap = (x: D) => fFull.format(d(x));
export const bulan = (x: D) => fMonth.format(d(x));

/** Ubah tanggal dan jam yang diketik pengguna (WIB) menjadi Date. */
export function fromWib(date: string, time: string): Date | null {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
	const r = new Date(`${date}T${time}:00${OFFSET}`);
	return Number.isNaN(r.getTime()) || wibDate(r) !== date ? null : r;
}

export function hariRelatif(x: D, now: D = new Date()): string {
	const a = wibDate(x);
	if (a === wibDate(now)) return 'Hari ini';
	if (a === wibDate(d(now).getTime() + 864e5)) return 'Besok';
	return hari(x);
}

export function lalu(x: D, now: D = new Date()): string {
	const m = Math.max(0, Math.round((d(now).getTime() - d(x).getTime()) / 6e4));
	if (m < 1) return 'baru saja';
	if (m < 60) return `${m} menit lalu`;
	if (m < 1440) return `${Math.floor(m / 60)} jam lalu`;
	if (m < 43200) return `${Math.floor(m / 1440)} hari lalu`;
	return fFull.format(d(x));
}

export function umur(birth: string | null, now: D = new Date()): number {
	if (!birth) return 0;
	const [y, m, day] = birth.split('-').map(Number);
	const [ny, nm, nd] = wibDate(now).split('-').map(Number);
	return ny - y - (nm < m || (nm === m && nd < day) ? 1 : 0);
}
