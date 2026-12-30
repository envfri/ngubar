<script lang="ts">import Seo from '#lib/ui/Seo.svelte'; let { data } = $props();</script>
<Seo judul="Donasi · {data.site}" uraian="Bantu {data.site} tetap gratis. Donasi dipakai untuk server, domain, dan email, tanpa keistimewaan apa pun di aplikasi." />
<main class="halaman"><h1>Bantu {data.site} tetap gratis</h1><p>Tidak ada fitur berbayar di sini. Donasi dipakai untuk server, domain, dan email. Donasi tidak memberi keistimewaan apa pun di peta.</p>
	<a class="btn utama" href={data.url} rel="noopener" target="_blank">Donasi</a><a class="teks" href="/">Kembali ke peta</a></main>
