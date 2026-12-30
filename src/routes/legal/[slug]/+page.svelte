<script lang="ts">
	import { page } from '$app/state';
	import Seo from '#lib/ui/Seo.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	let { data } = $props();
	const URAIAN: Record<string, string> = $derived({
		'aturan-main': `Aturan Main ${data.seo.situs}: siapa yang boleh ikut, cara membuat dan mengikuti ajakan ngopi, serta apa saja yang dilarang.`,
		privasi: `Kebijakan Privasi ${data.seo.situs}: data yang disimpan, siapa yang bisa melihatnya, berapa lama, dan cara mengunduh atau menghapusnya.`,
		'tanggung-jawab': `Tanggung jawab peserta dan ${data.seo.situs} dalam setiap pertemuan, serta arti tanda LinkedIn di profil.`,
		'tips-aman': `Tips aman bertemu teman ngopi baru dari ${data.seo.situs}: sebelum berangkat, saat bertemu, dan kalau merasa tidak nyaman.`
	});
</script>
<Seo judul="{data.title} · {data.seo.situs}" uraian={URAIAN[page.params.slug ?? ''] ?? `${data.title} ${data.seo.situs}.`} />
<main class="halaman baca">
	<div class="kepala"><a class="ikon" href="/" aria-label="Kembali"><Icon n="kembali" /></a><h1>{data.title}</h1></div>
	<nav class="baris bungkus" aria-label="Dokumen">{#each data.docs as d (d.slug)}<a class="chip" href="/legal/{d.slug}" aria-current={d.slug === page.params.slug ? 'page' : undefined}>{d.title}</a>{/each}</nav>
	<article class="kotak dokumen">{@html data.html}</article>
	<p class="mini redup">Versi {data.version}, berlaku sejak {data.at}.</p>
</main>
