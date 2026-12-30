<script lang="ts">let { data } = $props();</script>
<svelte:head><title>Ada aturan yang berubah</title></svelte:head>
<main class="halaman">
	<h1>Ada aturan yang berubah</h1><p class="redup">Baca sebentar, lalu setujui untuk melanjutkan.</p>
	{#each data.docs as d (d.slug)}<section class="kotak dokumen"><h2>{d.title}</h2>{@html d.html}</section>{/each}
	<form method="POST"><button class="btn utama penuh">Aku setuju</button></form>
	<form method="POST" action="/keluar"><button class="teks">Tidak setuju, keluar</button></form>
	<p class="mini redup">Kamu tetap bisa <a href="/akun">mengunduh atau menghapus datamu</a> tanpa menyetujui.</p>
</main>
