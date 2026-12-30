/** Naskah awal. Ini titik mulai, bukan nasihat hukum: minta ahli hukum meninjaunya sebelum dibuka untuk umum. */
export const LEGAL = {
	'aturan-main': { title: 'Aturan Main', consent: true, body: `{{situs}} mempertemukan orang untuk ngopi bareng di tempat umum. Bukan aplikasi kencan, bukan tempat jualan.

## Yang boleh ikut

- Usia minimal {{usia}} tahun. Tanggal lahir yang tidak benar membuat akun ditutup.
- Satu orang satu akun, dengan nama asli.

## Saat membuat dan mengikuti ajakan

- Gender host tampil di setiap ajakan. Pertimbangkan sebelum gabung.
- Bertemu hanya di kafe yang tertulis di ajakan. Jangan mengajak pindah ke tempat privat.
- Datang tepat waktu. Kalau batal, batalkan di aplikasi supaya tempatnya bisa dipakai orang lain.
- Bayar pesanan masing-masing.
- Tidak datang tanpa kabar tercatat di profil dan bisa membatasi akunmu sementara.

## Yang dilarang

- Jualan, merekrut, menawarkan investasi, asuransi, atau bisnis berjenjang.
- Menggoda, melecehkan, mengancam, atau menghina.
- Meminta uang, transfer, atau data pribadi seperti nomor HP dan alamat.
- Mengirim foto kafe yang bukan jepretanmu sendiri, atau yang memperlihatkan wajah orang.
- Memotret atau menyebarkan foto orang lain tanpa izinnya.

## Kalau dilanggar

1. Peringatan tertulis.
2. Tidak bisa membuat atau mengikuti ajakan untuk sementara.
3. Akun ditutup.

Laporan pelecehan, ancaman, atau permintaan uang bisa langsung menangguhkan akun sambil kami tinjau. Kamu bisa meminta peninjauan ulang ke {{kontak}}.` },
	'tanggung-jawab': { title: 'Tanggung Jawab', consent: true, body: `{{situs}} hanya mewadahi. Kami tidak hadir di pertemuan, tidak memeriksa latar belakang peserta, dan tidak menjamin perilaku siapa pun.

- Keputusan untuk bertemu, dan segala risikonya, ada pada tiap peserta.
- Tanda "LinkedIn dicek" berarti admin melihat bahwa nama di profil LinkedIn yang diisi orang itu sama dengan namanya di sini. Itu **bukan** bukti bahwa profil itu miliknya, dan bukan verifikasi identitas resmi.
- Tanggal lahir dan gender diisi sendiri oleh pengguna.

Hal ini tidak menghapus hak yang dijamin undang-undang, dan tidak mengurangi kewajiban kami melindungi data pribadimu serta menindaklanjuti laporan.` },
	privasi: { title: 'Kebijakan Privasi', consent: true, body: `Pengendali data: {{pengendali}}. Kontak: {{kontak}}.

## Data yang kami simpan

- Dari akun Google: nama, email, dan tautan foto. Kami tidak menerima kata sandimu.
- Kalau akunmu dibuatkan admin: kata sandimu disimpan dalam bentuk acak yang tidak bisa kami baca.
- Yang kamu isi: nama, username LinkedIn, tanggal lahir, nomor HP, gender, bio, foto profil, dan foto kafe yang kamu kirim.
- Yang kamu pilih: area yang ingin dikabari. Hanya nama kecamatannya, bukan lokasimu.
- Yang terjadi di aplikasi: ajakan, kehadiran, pesan, foto chat, laporan, dan jawabanmu atas "sudah pulang aman?". Jawaban itu hanya dilihat admin.

## Untuk apa

- Menjalankan ajakan, chat, dan notifikasi.
- Memastikan usia minimal, mencocokkan namamu dengan profil LinkedIn yang kamu isi (dilihat manual oleh admin), dan menangani laporan.

## Yang dilihat orang lain

- Pengguna yang sudah masuk melihat nama depan, inisial nama belakang, usia, foto, bio, dan riwayat ajakan yang **sudah selesai**.
- Kalau kamu menjadi host, gendermu juga terlihat di ajakan itu. Gender peserta lain tidak ditampilkan.
- Email, nomor HP, tanggal lahir, dan nama lengkap tidak pernah ditampilkan ke pengguna lain.
- Jarak ke kafe dihitung di HP-mu. Untuk menampilkan kafe di sekitar, yang dikirim ke server hanya area peta yang sedang kamu lihat atau lokasi yang dibulatkan sekitar 1 km, dan tidak disimpan.

- Teman seajakan, dan host yang sedang menimbang permintaanmu, bisa membuka tautan LinkedIn-mu.
- Foto kafe yang disetujui admin bisa dilihat siapa saja, tanpa nama pengirimnya.

## Berapa lama

- Foto berbingkai untuk sosmed dibuat di perangkatmu. Kami tidak menerima fotonya.
- Foto chat dihapus {{hari_foto}} hari setelah dikirim. Isi chat dihapus 90 hari setelah ajakan selesai.
- Isi chat hanya dibuka admin bila ada laporan, dan setiap pembukaan dicatat.
- Setelah akun dihapus, data pribadimu dihapus. Salinan di cadangan terenkripsi terhapus paling lambat 14 hari kemudian. Untuk akun yang ditutup karena pelanggaran, kami menyimpan sidik acak dari email dan nomor supaya tidak bisa mendaftar lagi.

## Pihak yang memproses

- Google untuk masuk, Cloudflare untuk menyaring robot dan bila dipakai menyimpan foto, Mailketing untuk email (kami mencatat jenis dan hasil pengirimannya selama 30 hari, tanpa isinya), serta layanan push dari pembuat browsermu.
- Peta dimuat dari OpenFreeMap. Foto kafe di halaman ajakan bisa dimuat langsung dari Google Maps, sehingga Google menerima alamat IP dan jenis browsermu sesuai [kebijakannya](https://policies.google.com/privacy).

## Hakmu

Kamu bisa mengunduh dan menghapus datamu sendiri dari halaman Akun. Untuk hak lain menurut UU 27/2022, hubungi {{kontak}}. Bila terjadi kebocoran data, kami memberi tahu kamu paling lambat 3x24 jam.` },
	'tips-aman': { title: 'Tips Aman', consent: false, body: `- Ketemu di dalam kafe yang tertulis di ajakan, bukan di parkiran atau tempat lain.
- Kabari satu teman: bagikan rencana dari halaman ajakan.
- Berangkat dan pulang sendiri. Jangan mau dijemput.
- Pesan minumanmu sendiri dan jangan ditinggal.
- Ngobrol lewat chat di sini, jangan buru-buru pindah ke WhatsApp.
- Kalau tidak nyaman, pulang saja. Kamu tidak perlu alasan.
- Jawab "Sudah pulang aman?" setelah selesai. Kalau ada yang tidak beres, admin langsung diberi tahu.
- Laporkan siapa pun yang meminta uang, menawarkan bisnis, atau memaksa pindah tempat.

Dalam keadaan darurat, hubungi **110** (polisi) atau **112** (layanan darurat). Untuk kekerasan terhadap perempuan dan anak, hubungi **SAPA 129**.` }
} as const;
export type LegalSlug = keyof typeof LEGAL;
export const isLegal = (s: string): s is LegalSlug => Object.hasOwn(LEGAL, s);
