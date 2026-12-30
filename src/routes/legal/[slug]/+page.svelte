<script lang="ts">
	import { page } from '$app/state';
	import Icon from '#lib/ui/Icon.svelte';
	let { data } = $props();
</script>
<svelte:head><title>{data.title} · NGUBAR</title></svelte:head>
<main class="halaman baca">
	<div class="kepala"><a class="ikon" href="/" aria-label="Kembali"><Icon n="kembali" /></a><h1>{data.title}</h1></div>
	<nav class="baris bungkus" aria-label="Dokumen">{#each data.docs as d (d.slug)}<a class="chip" href="/legal/{d.slug}" aria-current={d.slug === page.params.slug ? 'page' : undefined}>{d.title}</a>{/each}</nav>
	<article class="kotak dokumen">{@html data.html}</article>
	<p class="mini redup">Versi {data.version}, berlaku sejak {data.at}.</p>
</main>
