<script lang="ts">
	import Icon, { type IconName } from '#lib/ui/Icon.svelte';
	import Merek from '#lib/ui/Merek.svelte';
	import Seo from '#lib/ui/Seo.svelte';
	let { data } = $props();
	const s = $derived(data.seo.situs), kota = $derived(new Intl.ListFormat('id').format(data.kota));
	const LANGKAH = [['peta', 'Buka peta', 'Lihat siapa yang lagi buka ajakan ngopi di kafe dekatmu, lengkap dengan jam dan jumlah tempatnya.'], ['ajakan', 'Gabung atau ajak', 'Satu ketuk untuk gabung. Belum ada yang cocok? Pilih kafe dan jam, lalu buka ajakanmu sendiri.'], ['chat', 'Ketemu di kafe', 'Berkabar lewat chat ajakan, ketemu di dalam kafe, dan bayar pesanan masing-masing.']];
	const AMAN = $derived<[IconName, string, string][]>([
		['orang', 'Tahu siapa yang diajak ketemu', data.linkedin ? 'Setiap orang mengisi profil LinkedIn-nya, dan admin mengeceknya.' : 'Nama depan, usia, dan riwayat ngopinya terlihat sebelum kamu gabung.'],
		['perisai', 'Data pribadimu tertutup', 'Nomor HP dan emailmu tidak ditampilkan. Di peta, orang lain hanya melihat nama depan, inisial, dan usiamu.'],
		['cangkir', 'Selalu di tempat umum', 'Ajakan hanya bisa dibuat di kafe yang ada di peta, bukan di alamat pribadi.'],
		['awas', 'Ada yang memperhatikan', 'Setelah selesai kamu ditanya sudah pulang aman. Kalau ada masalah, admin langsung dikabari.']
	]);
	const TANYA = $derived([
		[`Apa itu ${s}?`, `${s} adalah tempat mencari teman ngopi. Kamu membuka ajakan di sebuah kafe, atau gabung ke ajakan orang lain yang ada di peta.`],
		['Apakah berbayar?', 'Tidak. Semua fiturnya gratis dan dikelola non-profit. Di kafe, tiap orang membayar pesanannya sendiri.'],
		['Apakah ini aplikasi kencan?', 'Bukan. Tidak ada swipe atau pencocokan pasangan. Tujuannya ngobrol, kerja bareng, bertukar cerita, atau main board game sambil ngopi.'],
		['Harus berdua?', `Tidak harus. Host menentukan jumlah tamunya, dari satu sampai ${data.tamu} orang. Ada juga ajakan khusus cewek atau khusus cowok.`],
		['Kota mana saja yang sudah ada?', data.nasional ? `Seluruh Indonesia. Sudah ada ${data.nasional.kafe.toLocaleString('id-ID')} kafe di ${data.nasional.kota} kota dan kabupaten. Kalau kafemu belum ada, kamu bisa mengusulkannya.` : `Sekarang ajakan bisa dibuat di ${kota}. Kota lain menyusul.`],
		...(data.linkedin ? [['Kenapa diminta username LinkedIn?', 'Supaya orang yang kamu temui jelas siapa. Tautannya hanya terlihat oleh teman seajakanmu dan admin, tidak ke semua pengguna.']] : []),
		['Perlu memasang aplikasi?', 'Tidak. Cukup dibuka di browser HP atau komputer. Kalau mau, bisa dipasang ke layar utama HP supaya terasa seperti aplikasi.'],
		['Siapa yang boleh ikut?', `Siapa saja yang berusia ${data.usia} tahun ke atas dan setuju dengan Aturan Main.`]
	]);
	const ld = $derived([
		{ '@type': 'AboutPage', name: `Tentang ${s}`, url: `${data.seo.asal}/tentang`, inLanguage: 'id', isPartOf: { '@id': `${data.seo.asal}/#situs` } },
		{ '@type': 'FAQPage', mainEntity: TANYA.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }
	]);
</script>
<Seo judul="Tentang {s}: cari teman ngopi, gratis" uraian="Cara kerja {s}: buka peta, gabung ajakan ngopi, dan ketemu di kafe. Gratis, non-profit, dan bukan aplikasi kencan. Khusus {data.usia} tahun ke atas." data={ld} />
<header><a class="mk" href="/"><Merek s={38} />{s}</a><a class="btn utama kecil" href="/">{data.masuk ? 'Buka peta' : 'Masuk'}</a></header>
<section class="hero"><div class="w"><div class="kata"><h1>Pengin ngopi, tapi nggak ada temannya?</h1><p>{s} mempertemukan orang yang mau ngopi bareng. Lihat ajakan di peta, gabung, lalu ketemu di kafe.</p><a class="btn besar" href="/">{data.masuk ? 'Lihat ajakan di peta' : 'Mulai sekarang, gratis'}</a></div><div class="gambar"><Merek s={280} /></div></div></section>
<main class="w">
	<section aria-labelledby="cara"><h2 id="cara">Cara kerjanya</h2><ol class="g3">{#each LANGKAH as [g, j, t], i (j)}<li class="kotak tumpuk"><img src="/ilustrasi/{g}.svg" alt="" width="200" height="142" loading="lazy" /><h3>{i + 1}. {j}</h3><p>{t}</p></li>{/each}</ol></section>
	<section aria-labelledby="aman"><h2 id="aman">Dibuat supaya lebih aman</h2><ul class="g4">{#each AMAN as [n, j, t] (j)}<li class="kotak baris" style="align-items:flex-start"><span class="ik"><Icon {n} /></span><div><h3>{j}</h3><p>{t}</p></div></li>{/each}</ul><p class="kecil redup">Tidak ada cara yang menjamin keamanan sepenuhnya. Baca juga <a href="/legal/tips-aman">Tips Aman</a> dan <a href="/legal/tanggung-jawab">Tanggung Jawab</a>.</p></section>
	<section aria-labelledby="tanya"><h2 id="tanya">Yang sering ditanyakan</h2><div class="tanya">{#each TANYA as [q, a], i (q)}<details class="kotak" open={i === 0}><summary>{q}</summary><p>{a}</p></details>{/each}</div></section>
	<nav class="kaki" aria-label="Dokumen"><a href="/legal/aturan-main">Aturan Main</a><a href="/legal/privasi">Kebijakan Privasi</a><a href="/legal/tanggung-jawab">Tanggung Jawab</a><a href="/legal/tips-aman">Tips Aman</a>{#if data.kontak}<a href="mailto:{data.kontak}">Kontak</a>{/if}</nav>
</main>
<style>
	header { display: flex; justify-content: space-between; align-items: center; padding: calc(12px + env(safe-area-inset-top)) 16px 12px; background: var(--putih); border-bottom: var(--b); } .mk { display: flex; align-items: center; gap: 10px; font-size: 22px; font-weight: 800; letter-spacing: -1px; text-decoration: none; }
	.w { width: 100%; max-width: 1120px; margin: 0 auto; padding-inline: 16px; } .hero { background: var(--kuning); border-bottom: var(--b); } .hero .w { padding-block: 44px 48px; } .kata { display: flex; flex-direction: column; align-items: flex-start; gap: 16px; } .gambar { display: none; }
	h1 { font-size: clamp(34px, 6vw, 60px); line-height: 1.08; letter-spacing: -0.035em; max-width: 15em; text-wrap: balance; } .hero p { font-size: 18px; font-weight: 600; max-width: 34em; } .besar { min-height: 54px; padding-inline: 24px; font-size: 16px; }
	main { padding-block: 40px 48px; display: flex; flex-direction: column; gap: 44px; } section { display: flex; flex-direction: column; gap: 16px; } h2 { font-size: 26px; letter-spacing: -0.02em; } h3 { font-size: 17px; }
	.g3, .g4 { display: grid; gap: 16px; } .g3 img { align-self: center; } .ik { width: 44px; height: 44px; flex: none; display: grid; place-items: center; background: var(--hijau-muda); border: var(--b); border-radius: 12px; }
	.tanya { display: grid; gap: 12px; } summary { cursor: pointer; font-weight: 800; min-height: 28px; } details p { padding-top: 8px; } .kaki { display: flex; flex-wrap: wrap; gap: 8px 20px; font-size: 14px; font-weight: 700; }
	@media (min-width: 960px) { .hero .w { display: flex; align-items: center; justify-content: space-between; gap: 40px; } .gambar { display: block; padding-right: 24px; } }
	@media (min-width: 760px) { header { padding-inline: 24px; } .w { padding-inline: 24px; } .g3 { grid-template-columns: repeat(3, minmax(0, 1fr)); } .g4 { grid-template-columns: repeat(2, minmax(0, 1fr)); } .tanya { grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: start; } }
</style>
