# Sumber data kafe

`kafe-jakarta.csv` berisi 5.666 kafe di DKI Jakarta dari [Overture Maps Foundation](https://overturemaps.org), rilis 2026-12-16.0:

- Tempat: tema *places*, lisensi [CDLA-Permissive-2.0](https://cdla.dev/permissive-2-0/). Isinya antara lain dari Meta, Foursquare, dan Microsoft.
- Nama kecamatan dan kota: tema *divisions*, sebagian dari OpenStreetMap ([ODbL](https://opendatacommons.org/licenses/odbl/)).

Yang diambil hanya kategori kafe dan kedai kopi dengan tingkat keyakinan minimal 0,77. Datanya tidak sempurna: sebagian kafe bisa sudah tutup atau alamatnya kurang tepat. Admin bisa memblokir tempat, dan pengguna bisa mengusulkan yang belum ada.

Kota lain: siapkan CSV dengan kolom `source_id,name,address,area,city,lat,lng`, lalu `npm run db:kafe -- berkas.csv overture`.
