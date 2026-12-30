<script lang="ts">
	import Icon from '#lib/ui/Icon.svelte';
	import Sosmed from '#lib/ui/Sosmed.svelte';
	import { ambilGambar } from '#lib/ui/ambilGambar.ts';
	import { onMount } from 'svelte';
	import { stempel, tingkat } from '#lib/shared/stempel.ts';
	let { data } = $props();
	const n = $derived(data.caps.length), area = $derived(new Set(data.caps.map((c) => c.area).filter(Boolean)).size), t = $derived(tingkat(n));
	const gambar = ambilGambar((u) => [`/paspor-gambar?jenis=${u}`, `paspor-kafe-${u}.png`]);
	onMount(() => { if (data.sendiri && data.caps.length) gambar.siapkan(); });
	const teks = $derived(`Paspor kafeku: ${n} kafe di ${area} area.`);
</script>
<svelte:head><title>Paspor kafe {data.u.nama}</title></svelte:head>
<main class={['halaman', { lebar: data.sendiri && n }]}>
	<div class="kepala"><button class="ikon" onclick={() => history.back()} aria-label="Kembali"><Icon n="kembali" /></button><h1>Paspor kafe</h1></div>
	<div class={{ belah: data.sendiri && n, tumpuk: !(data.sendiri && n) }}>
	<section class="buku">
		<div class="sampul"><div class="mulur"><b class="nm">{data.u.nama}</b><p>{n} kafe · {area} area</p></div>{#if t.kini}<span class="tanda gelap">{t.kini.nama}</span>{/if}</div>
		{#if t.nanti && data.sendiri}<div class="maju"><div class="bar" role="progressbar" aria-valuenow={n} aria-valuemin="0" aria-valuemax={t.nanti.n} aria-label="Menuju {t.nanti.nama}"><i style:width="{(n / t.nanti.n) * 100}%"></i></div><p class="mini">{t.nanti.n - n} kafe lagi menuju <b>{t.nanti.nama}</b></p></div>{/if}
		<ul class="kisi">
			{#each data.caps as c (c.id)}<li><svg viewBox="0 0 240 240" role="img" aria-label="Stempel {c.place}{c.area ? `, ${c.area}` : ''}, {c.n} kali">{@html stempel(c)}</svg></li>{/each}
			{#if data.sendiri}{#each { length: Math.max(1, 6 - n) } as _, i (i)}<li class="kosong"><Icon n="cangkir" s={34} w={1.6} /></li>{/each}{/if}
		</ul>
	</section>
	<div class="tumpuk">{#if data.sendiri}
		{#if n}<Sosmed buat={gambar.ambil} salin={() => teks} {teks} />
		{:else}<p class="putus">Stempel pertamamu muncul setelah ngopi bareng selesai.</p><a class="btn utama" href="/">Cari ajakan</a>{/if}
	{:else if !n}<p class="putus">Belum ada stempel.</p>{/if}
	<p class="mini redup">Satu stempel untuk tiap kafe, dari ajakan yang sudah selesai dan ada temannya.</p></div></div>
</main>
<style>
	.buku { background: #fffdf6; border: var(--b); border-radius: 22px; box-shadow: var(--bayang); overflow: hidden; } .sampul { display: flex; align-items: center; gap: 10px; padding: 16px 18px; background: var(--kuning); border-bottom: var(--b); font-weight: 700; } .nm { font-size: 22px; line-height: 1.2; }
	.maju { padding: 14px 18px 0; display: flex; flex-direction: column; gap: 6px; } .bar { height: 12px; background: var(--abu); border: var(--b); border-radius: 8px; overflow: hidden; } .bar i { display: block; height: 100%; background: var(--hijau); }
	.kisi { display: grid; grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); gap: 12px; padding: 18px; } li { aspect-ratio: 1; } svg { width: 100%; height: 100%; display: block; } .kosong { display: grid; place-items: center; border: 2px dashed #b9c2ba; border-radius: 50%; color: #8a968e; margin: 8%; }
	@media (min-width: 900px) { .kisi { grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); padding: 24px; } }
</style>
