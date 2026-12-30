// Jam ajakan selalu memakai zona waktu kafenya. Selain itu (umur, laporan admin) memakai WIB.
export type Zona = 'WIB' | 'WITA' | 'WIT';
const ZONA: Record<Zona, { tz: string; offset: string }> = {
	WIB: { tz: 'Asia/Jakarta', offset: '+07:00' }, WITA: { tz: 'Asia/Makassar', offset: '+08:00' }, WIT: { tz: 'Asia/Jayapura', offset: '+09:00' }
};
export const zona = (s: unknown): Zona => (s === 'WITA' || s === 'WIT' ? s : 'WIB');
/** Zona perangkat ini, sebagai tebakan awal sebelum kafe dipilih. */
export const zonaPerangkat = (): Zona => { const m = -new Date().getTimezoneOffset(); return m === 480 ? 'WITA' : m === 540 ? 'WIT' : 'WIB'; };

const f = (o: Intl.DateTimeFormatOptions, l = 'id-ID') => Object.fromEntries(Object.entries(ZONA).map(([z, v]) => [z, new Intl.DateTimeFormat(l, { timeZone: v.tz, ...o })])) as Record<Zona, Intl.DateTimeFormat>;
const fDay = f({ weekday: 'long', day: 'numeric', month: 'short' });
const fFull = f({ weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });
const fMonth = f({ month: 'short', year: 'numeric' });
const fParts = f({ year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }, 'en-CA');

type D = Date | string | number;
const d = (x: D) => (x instanceof Date ? x : new Date(x));

function parts(x: D, z: Zona) {
	const p = Object.fromEntries(fParts[z].formatToParts(d(x)).map((v) => [v.type, v.value]));
	return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}
export const tglZona = (x: D, z: Zona) => parts(x, z).date;
export const jamZona = (x: D, z: Zona) => parts(x, z).time;
export const wibDate = (x: D) => tglZona(x, 'WIB');
export const wibTime = (x: D) => jamZona(x, 'WIB');
export const jam = (x: D, z: Zona = 'WIB') => jamZona(x, z).replace(':', '.');
/** "19.00–20.00 WITA". Zonanya selalu ditulis supaya jelas bagi yang sedang di zona lain. */
export const rentang = (a: D, b: D, z: Zona) => `${jam(a, z)}–${jam(b, z)} ${z}`;
export const hari = (x: D, z: Zona = 'WIB') => fDay[z].format(d(x));
export const hariLengkap = (x: D, z: Zona = 'WIB') => fFull[z].format(d(x));
export const bulan = (x: D) => fMonth.WIB.format(d(x));

/** Ubah tanggal dan jam yang diketik pengguna, menurut zona kafenya, menjadi Date. */
export function dariJam(date: string, time: string, z: Zona): Date | null {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
	const r = new Date(`${date}T${time}:00${ZONA[z].offset}`);
	return Number.isNaN(r.getTime()) || tglZona(r, z) !== date ? null : r;
}
export const fromWib = (date: string, time: string) => dariJam(date, time, 'WIB');

export function hariRelatif(x: D, z: Zona = 'WIB', now: D = new Date()): string {
	const a = tglZona(x, z);
	if (a === tglZona(now, z)) return 'Hari ini';
	if (a === tglZona(d(now).getTime() + 864e5, z)) return 'Besok';
	return hari(x, z);
}

export function lalu(x: D, now: D = new Date()): string {
	const m = Math.max(0, Math.round((d(now).getTime() - d(x).getTime()) / 6e4));
	if (m < 1) return 'baru saja';
	if (m < 60) return `${m} menit lalu`;
	if (m < 1440) return `${Math.floor(m / 60)} jam lalu`;
	if (m < 43200) return `${Math.floor(m / 1440)} hari lalu`;
	return fFull.WIB.format(d(x));
}

export function umur(birth: string | null, now: D = new Date()): number {
	if (!birth) return 0;
	const [y, m, day] = birth.split('-').map(Number);
	const [ny, nm, nd] = wibDate(now).split('-').map(Number);
	return ny - y - (nm < m || (nm === m && nd < day) ? 1 : 0);
}
