<script lang="ts">
	import { page } from '$app/state';
</script>
<svelte:head><title>{page.status} · NGUBAR</title></svelte:head>
<main class="halaman" style="min-height:80dvh;justify-content:center">
	<p class="tanda kuning" style="align-self:flex-start">{page.status}</p>
	<h1>{page.status === 404 ? 'Halaman ini tidak ada.' : 'Ada yang salah.'}</h1>
	<p>{page.status === 404 ? 'Mungkin ajakannya sudah dihapus atau tautannya salah ketik.' : (page.error?.message ?? 'Coba muat ulang sebentar lagi.')}</p>
	<a class="btn utama" href="/">Kembali ke peta</a>
</main>
