<script lang="ts">
	import Icon from '#lib/ui/Icon.svelte';
	import { stempel, tingkat } from '#lib/shared/stempel.ts';
	let { data } = $props();
	const n = $derived(data.caps.length), area = $derived(new Set(data.caps.map((c) => c.area).filter(Boolean)).size), t = $derived(tingkat(n));
	let info = $state(''), sibuk = $state(false);
	async function bagi() {
		sibuk = true; info = '';
		try {
			const b = await (await fetch('/paspor-gambar')).blob(), file = new File([b], 'paspor-kafe.png', { type: 'image/png' });
			if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text: `Paspor kafeku: ${n} kafe di ${area} area.` });
			else { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = file.name; a.click(); URL.revokeObjectURL(a.href); info = 'Gambarnya terunduh. Tinggal unggah ke Story.'; }
		} catch (e) { if ((e as Error).name !== 'AbortError') info = 'Belum bisa membagikan. Coba lagi.'; }
		sibuk = false;
	}
</script>
<svelte:head><title>Paspor kafe {data.u.nama}</title></svelte:head>
<main class="halaman">
	<div class="kepala"><button class="ikon" onclick={() => history.back()} aria-label="Kembali"><Icon n="kembali" /></button><h1>Paspor kafe</h1></div>
	<section class="buku">
		<div class="sampul"><div class="mulur"><b class="nm">{data.u.nama}</b><p>{n} kafe · {area} area</p></div>{#if t.kini}<span class="tanda gelap">{t.kini.nama}</span>{/if}</div>
		{#if t.nanti && data.sendiri}<div class="maju"><div class="bar" role="progressbar" aria-valuenow={n} aria-valuemin="0" aria-valuemax={t.nanti.n} aria-label="Menuju {t.nanti.nama}"><i style:width="{(n / t.nanti.n) * 100}%"></i></div><p class="mini">{t.nanti.n - n} kafe lagi menuju <b>{t.nanti.nama}</b></p></div>{/if}
		<ul class="kisi">
			{#each data.caps as c (c.id)}<li><svg viewBox="0 0 240 240" role="img" aria-label="Stempel {c.place}{c.area ? `, ${c.area}` : ''}, {c.n} kali">{@html stempel(c)}</svg></li>{/each}
			{#if data.sendiri}{#each { length: Math.max(1, 6 - n) } as _, i (i)}<li class="kosong"><Icon n="cangkir" s={34} w={1.6} /></li>{/each}{/if}
		</ul>
	</section>
	{#if data.sendiri}
		{#if n}<button class="btn utama" onclick={bagi} disabled={sibuk}><Icon n="bagi" />{sibuk ? 'Menyiapkan…' : 'Bagikan ke Story'}</button>{#if info}<p class="pesan" role="status">{info}</p>{/if}
		{:else}<p class="putus">Stempel pertamamu muncul setelah ngopi bareng selesai.</p><a class="btn utama" href="/">Cari ajakan</a>{/if}
	{:else if !n}<p class="putus">Belum ada stempel.</p>{/if}
	<p class="mini redup">Satu stempel untuk tiap kafe, dari ajakan yang sudah selesai dan ada temannya.</p>
</main>
<style>
	.buku { background: #fffdf6; border: var(--b); border-radius: 22px; box-shadow: var(--bayang); overflow: hidden; } .sampul { display: flex; align-items: center; gap: 10px; padding: 16px 18px; background: var(--kuning); border-bottom: var(--b); font-weight: 700; } .nm { font-size: 22px; line-height: 1.2; }
	.maju { padding: 14px 18px 0; display: flex; flex-direction: column; gap: 6px; } .bar { height: 12px; background: var(--abu); border: var(--b); border-radius: 8px; overflow: hidden; } .bar i { display: block; height: 100%; background: var(--hijau); }
	.kisi { display: grid; grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); gap: 12px; padding: 18px; } li { aspect-ratio: 1; } svg { width: 100%; height: 100%; display: block; } .kosong { display: grid; place-items: center; border: 2px dashed #b9c2ba; border-radius: 50%; color: #8a968e; margin: 8%; }
</style>
