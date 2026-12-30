<script lang="ts">
	import { page } from '$app/state';
	/**
	 * Judul, uraian, dan pratinjau tautan. Alamat resminya selalu tanpa parameter, supaya mesin pencari tidak menganggap ?next=... halaman lain.
	 * rahasia: pratinjaunya tetap tampil saat dibagikan, tetapi halamannya tidak masuk mesin pencari.
	 */
	let { judul, uraian, gambar = '/og.png', alt = '', rahasia = false, data }: { judul: string; uraian: string; gambar?: string; alt?: string; rahasia?: boolean; data?: object[] } = $props();
	const s = $derived(page.data.seo), url = $derived(s.asal + page.url.pathname), img = $derived(s.asal + gambar);
	// "<" diganti supaya isi teks tidak bisa menutup elemen script.
	const ld = $derived(data ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': data }).replaceAll('<', '\\u003c')}<` + '/script>' : '');
</script>
<svelte:head>
	<title>{judul}</title>
	<meta name="description" content={uraian} />
	<link rel="canonical" href={url} />
	{#if rahasia || !s.indeks}<meta name="robots" content="noindex" />{:else}<meta name="robots" content="index, follow, max-image-preview:large" />{/if}
	{#if s.google && !rahasia}<meta name="google-site-verification" content={s.google} />{/if}
	<meta property="og:type" content="website" /><meta property="og:site_name" content={s.situs} /><meta property="og:locale" content="id_ID" />
	<meta property="og:title" content={judul} /><meta property="og:description" content={uraian} /><meta property="og:url" content={url} />
	<meta property="og:image" content={img} /><meta property="og:image:type" content="image/png" /><meta property="og:image:width" content="1200" /><meta property="og:image:height" content="630" /><meta property="og:image:alt" content={alt || judul} />
	<meta name="twitter:card" content="summary_large_image" /><meta name="twitter:title" content={judul} /><meta name="twitter:description" content={uraian} /><meta name="twitter:image" content={img} />
	{#if ld}{@html ld}{/if}
</svelte:head>
