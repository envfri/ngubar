# Sumber data kafe

`kafe-indonesia.csv.gz` berisi 86.992 kafe di 494 kota dan kabupaten dari [Overture Maps Foundation](https://overturemaps.org), rilis 2026-12-16.0:

- Tempat: tema *places*, lisensi [CDLA-Permissive-2.0](https://cdla.dev/permissive-2-0/). Isinya antara lain dari Meta, Foursquare, dan Microsoft.
- Nama kecamatan, kota, dan provinsi: tema *divisions*, sebagian dari OpenStreetMap ([ODbL](https://opendatacommons.org/licenses/odbl/)).

Yang diambil: kategori kafe dan kedai kopi dengan tingkat keyakinan minimal 0,6, atau 0,4 bila namanya jelas kafe (kopi, coffee, warkop, dan semacamnya), serta tempat makan yang namanya jelas kafe dengan keyakinan minimal 0,6. Datanya tidak sempurna: sebagian kafe bisa sudah tutup atau alamatnya kurang tepat. Batas kecamatan belum tersedia untuk semua daerah; di sana kolom `area` diisi nama kotanya. Kolom `tz` (WIB, WITA, WIT) mengikuti provinsi.

Admin bisa memblokir tempat, dan pengguna bisa mengusulkan yang belum ada. Menambah data lain: siapkan CSV dengan kolom `source_id,name,address,area,city,lat,lng,tz`, lalu `npm run db:kafe -- berkas.csv nama-sumber`.
