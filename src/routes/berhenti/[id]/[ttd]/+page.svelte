<script lang="ts">
	import { enhance } from '$app/forms';
	import Merek from '#lib/ui/Merek.svelte';
	let { data } = $props();
</script>
<svelte:head><title>Pengaturan email · {data.seo.situs}</title><meta name="robots" content="noindex" /></svelte:head>
<main class="halaman" style="min-height:80dvh;justify-content:center"><Merek s={64} />
	<h1>{data.nyala ? 'Berhenti menerima email?' : 'Email sudah dimatikan'}</h1>
	<p>{data.nyala ? 'Kabar ajakan, pengingat, dan pembatalan tidak lagi dikirim ke emailmu. Kamu tetap bisa melihatnya di aplikasi.' : 'Kabar tetap muncul di aplikasi. Kamu bisa menyalakannya lagi kapan saja.'}</p>
	<form method="POST" {@attach enhance()}><button class={['btn penuh', { utama: data.nyala }]} name="nyala" value={data.nyala ? '0' : '1'}>{data.nyala ? 'Ya, berhenti' : 'Nyalakan lagi'}</button></form>
	<a class="teks" href="/">Buka {data.seo.situs}</a>
</main>
