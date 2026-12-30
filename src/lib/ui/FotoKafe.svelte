<script lang="ts">
	import Icon from './Icon.svelte';
	import { kecilkan } from './kecilkan.ts';
	import Lembar from './Lembar.svelte';
	let { tempat, boleh, google }: { google: boolean; tempat: { lat: number; lng: number; id: string; name: string; address: string; area: string; city: string; foto: string[] }; boleh: boolean } = $props();
	let buka = $state(false), besar = $state<string | null>(null), kirim = $state(false), sibuk = $state(false), hasil = $state<{ ok: boolean; message: string } | null>(null);
	// Tautan biasa ke Google Maps: gratis, tanpa API, dan fotonya tetap dilihat di Google.
	const maps = $derived(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([tempat.name, tempat.address, tempat.area, tempat.city].filter(Boolean).join(', '))}`);
	const arah = $derived(`https://www.google.com/maps/dir/?api=1&destination=${tempat.lat}%2C${tempat.lng}`);
	let bingkai = $state<HTMLIFrameElement>(), tinggi = $state(0), gagal = $state(false);
	function kabar(e: MessageEvent) {
		if (e.origin !== location.origin || e.source !== bingkai?.contentWindow) return;
		if (e.data?.google === 'tinggi') tinggi = Math.min(600, Math.max(0, Number(e.data.px) || 0));
		else if (e.data?.google === 'gagal') gagal = true;
	}
	async function pilih(e: Event) {
		const el = e.currentTarget as HTMLInputElement, f = el.files?.[0];
		if (!f) return;
		sibuk = true; hasil = null;
		try { const fd = new FormData(); fd.append('foto', await kecilkan(f), 'foto.jpg'); hasil = await (await fetch(`/api/kafe/${tempat.id}/foto`, { method: 'POST', body: fd })).json(); }
		catch { hasil = { ok: false, message: 'Foto belum terkirim. Periksa koneksimu.' }; }
		sibuk = false; el.value = '';
	}
</script>
<svelte:window onmessage={kabar} />
{#if tempat.foto.length}
	<div class={['strip', { satu: tempat.foto.length === 1 }]} role="group" aria-label="Foto {tempat.name}">
		{#each tempat.foto as f, i (f)}<button onclick={() => { besar = f; buka = true; }} aria-label="Perbesar foto {i + 1} dari {tempat.foto.length}"><img src={f} alt="Suasana {tempat.name}" loading={i ? 'lazy' : 'eager'} /></button>{/each}
	</div>
{:else if google && !gagal}
	<iframe bind:this={bingkai} class={{ siap: tinggi > 0 }} src="/google/{tempat.id}" title="Foto {tempat.name} dari Google Maps" loading="lazy" style:height="{tinggi || 220}px"></iframe>
{/if}
<div class="baris bungkus aksi">
	<a class="chip arah" href={arah} target="_blank" rel="noopener"><Icon n="bidik" s={16} />Arah Google Maps</a>
	<a class="chip" href={maps} target="_blank" rel="noopener" aria-label="Lihat {tempat.name} di Google Maps"><Icon n="pin" s={16} />{google && !gagal ? 'Lihat di Maps' : 'Lihat foto'}</a>
	{#if boleh}<button class="chip" onclick={() => { kirim = true; hasil = null; }}><Icon n="kamera" s={16} />Tambah foto</button>{/if}
</div>
<Lembar bind:buka judul={tempat.name}>{#if besar}<img src={besar} alt="Suasana {tempat.name}, ukuran penuh" style="width:100%;border-radius:12px;display:block" />{/if}</Lembar>
<Lembar bind:buka={kirim} judul="Tambah foto kafe">
	{#if hasil?.ok}<p class="pesan oke" role="status">{hasil.message}</p><button class="btn utama" onclick={() => (kirim = false)}>Selesai</button>
	{:else}
		<p>Bantu yang lain mengenali tempatnya: bagian depan, suasana, atau tempat duduk.</p>
		<ul class="cek"><li>Jepretanmu sendiri, bukan dari internet.</li><li>Jangan sampai wajah orang terlihat jelas.</li></ul>
		{#if hasil}<p class="pesan salah" role="alert">{hasil.message}</p>{/if}
		<label class={['btn', 'utama', { mati: sibuk }]}><Icon n="kamera" />{sibuk ? 'Mengirim…' : 'Pilih foto'}<input class="sr" type="file" accept="image/*" onchange={pilih} disabled={sibuk} /></label>
	{/if}
</Lembar>
<style>
	.strip { display: grid; grid-auto-flow: column; grid-auto-columns: 78%; gap: 10px; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; } .strip.satu { grid-auto-columns: 100%; }
	.strip button { padding: 0; border: var(--b); border-radius: 16px; overflow: hidden; scroll-snap-align: start; background: var(--abu); aspect-ratio: 16 / 10; } .strip img { width: 100%; height: 100%; object-fit: cover; display: block; }
	iframe { width: 100%; border: 0; display: block; border-radius: 16px; background: var(--abu); } iframe.siap { background: none; }
	.arah { background: var(--kuning); } .aksi { gap: 8px; } .cek { list-style: disc; padding-left: 20px; } .mati { opacity: 0.6; } label:focus-within { outline: 3px solid #2563eb; outline-offset: 2px; }
	@media (min-width: 900px) { .strip { grid-auto-columns: 320px; } .strip.satu { grid-auto-columns: min(100%, 560px); } }
</style>
