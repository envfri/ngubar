// Impor kafe dari CSV (boleh .gz): source_id,name,address,area,city,lat,lng,tz
// Pakai: node scripts/impor-kafe.mjs [berkas.csv] [nama-sumber] [--baru] [--kota="Kota Bandung,Makassar"]
//   --baru  hanya menambah yang belum ada, jadi perubahan dari admin tidak tertimpa
//   --kota  hanya kota atau kabupaten ini
import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import postgres from 'postgres';
if (existsSync('.env')) process.loadEnvFile('.env');
const opsi = process.argv.slice(2).filter((a) => a.startsWith('--')), baru = opsi.includes('--baru'), kota = opsi.find((o) => o.startsWith('--kota='))?.slice(7).split(',').map((s) => s.trim());
const [file = 'data-awal/kafe-indonesia.csv.gz', source = 'overture'] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
function csv(s) {
	const rows = []; let row = [], cur = '', q = false;
	for (let i = 0; i < s.length; i++) {
		const c = s[i];
		if (q) { if (c === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
		else if (c === '"') q = true;
		else if (c === ',') { row.push(cur); cur = ''; }
		else if (c === '\n') { row.push(cur.replace(/\r$/, '')); rows.push(row); row = []; cur = ''; }
		else cur += c;
	}
	if (cur || row.length) { row.push(cur); rows.push(row); }
	const [h, ...r] = rows;
	return r.filter((x) => x.length === h.length).map((x) => Object.fromEntries(h.map((k, i) => [k, x[i]])));
}
// Tanpa kolom tz, zonanya dikira-kira dari bujur. Tulis kolomnya untuk Kalimantan, karena batasnya tidak lurus.
const zona = (r, lng) => (['WIB', 'WITA', 'WIT'].includes(r.tz) ? r.tz : lng < 114.4 ? 'WIB' : lng < 125.5 ? 'WITA' : 'WIT');
const isi = readFileSync(file), rows = csv((file.endsWith('.gz') ? gunzipSync(isi) : isi).toString('utf8')).filter((r) => !kota || kota.includes(r.city))
	.map((r) => ({ name: r.name, address: r.address ?? '', area: r.area ?? '', city: r.city ?? '', lat: Number(r.lat), lng: Number(r.lng), tz: zona(r, Number(r.lng)), source, source_id: r.source_id || `${r.name}|${r.lat}|${r.lng}` }))
	.filter((r) => r.name && Number.isFinite(r.lat) && Number.isFinite(r.lng));
const pg = postgres(process.env.DATABASE_URL, { max: 1 });
let n = 0;
for (let i = 0; i < rows.length; i += 1000)
	n += (await pg`insert into places ${pg(rows.slice(i, i + 1000), 'name', 'address', 'area', 'city', 'lat', 'lng', 'tz', 'source', 'source_id')}
		on conflict (source, source_id) ${baru ? pg`do nothing` : pg`do update set name = excluded.name, address = excluded.address, area = excluded.area, city = excluded.city, lat = excluded.lat, lng = excluded.lng, tz = excluded.tz`}`).count;
if (n) await pg`analyze places`;
console.log(baru ? `${n} kafe baru ditambahkan.` : `${n} kafe diimpor dari ${file}.`);
await pg.end();
