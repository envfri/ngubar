<script lang="ts">let { data } = $props();</script>
<svelte:head><title>Donasi · {data.site}</title></svelte:head>
<main class="halaman"><h1>Bantu {data.site} tetap gratis</h1><p>Tidak ada fitur berbayar di sini. Donasi dipakai untuk server, domain, dan email. Donasi tidak memberi keistimewaan apa pun di peta.</p>
	<a class="btn utama" href={data.url} rel="noopener" target="_blank">Donasi</a><a class="teks" href="/">Kembali ke peta</a></main>
