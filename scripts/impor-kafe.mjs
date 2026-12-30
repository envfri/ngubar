// Impor kafe dari CSV: source_id,name,address,area,city,lat,lng
// Pakai: node scripts/impor-kafe.mjs [berkas.csv] [nama-sumber]
import { existsSync, readFileSync } from 'node:fs';
import postgres from 'postgres';
if (existsSync('.env')) process.loadEnvFile('.env');
const [file = 'data-awal/kafe-jakarta.csv', source = 'overture'] = process.argv.slice(2);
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
const rows = csv(readFileSync(file, 'utf8')).map((r) => ({ name: r.name, address: r.address ?? '', area: r.area ?? '', city: r.city ?? '', lat: Number(r.lat), lng: Number(r.lng), source, source_id: r.source_id || `${r.name}|${r.lat}|${r.lng}` }))
	.filter((r) => r.name && Number.isFinite(r.lat) && Number.isFinite(r.lng));
const pg = postgres(process.env.DATABASE_URL, { max: 1 });
for (let i = 0; i < rows.length; i += 500)
	await pg`insert into places ${pg(rows.slice(i, i + 500), 'name', 'address', 'area', 'city', 'lat', 'lng', 'source', 'source_id')}
		on conflict (source, source_id) do update set name = excluded.name, address = excluded.address, area = excluded.area, city = excluded.city, lat = excluded.lat, lng = excluded.lng`;
console.log(`${rows.length} kafe diimpor dari ${file}.`);
await pg.end();
