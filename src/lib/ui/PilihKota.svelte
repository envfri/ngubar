<script lang="ts">
	import Icon from './Icon.svelte';
	import { kotaDi, semuaKota, type Kota } from './kota.ts';
	import Lembar from './Lembar.svelte';
	let { buka = $bindable(false), kota, onpilih }: { buka?: boolean; kota: Kota | null; onpilih: (k: Kota | null) => void } = $props();
	let semua = $state.raw<Kota[]>([]), q = $state(''), pesan = $state(''), mencari = $state(false);
	$effect(() => { if (buka && !semua.length) semuaKota().then((k) => (semua = k), () => (pesan = 'Daftar kota belum bisa dimuat. Coba lagi.')); if (!buka) { q = ''; pesan = ''; } });
	// Kota terbesar dulu; begitu mengetik, yang namanya berawalan sama didahulukan.
	const hasil = $derived.by(() => {
		const s = q.trim().toLowerCase();
		if (!s) return semua.slice(0, 24);
		const awal = (n: string) => n.toLowerCase().replace(/^(kota|kab\.) /, '').startsWith(s);
		return semua.filter((k) => k.name.toLowerCase().includes(s)).sort((a, b) => Number(awal(b.name)) - Number(awal(a.name))).slice(0, 40);
	});
	const pilih = (k: Kota | null) => { onpilih(k); buka = false; };
	function lokasi() {
		pesan = '';
		if (!navigator.geolocation) { pesan = 'Browser ini tidak bisa membaca lokasi.'; return; }
		mencari = true;
		navigator.geolocation.getCurrentPosition(async (p) => {
			try { const k = await kotaDi({ lat: p.coords.latitude, lng: p.coords.longitude }); if (k) pilih(k); else pesan = 'Belum ada kota di dekatmu. Pilih dari daftar.'; } catch { pesan = 'Daftar kota belum bisa dimuat. Coba lagi.'; }
			mencari = false;
		}, () => { mencari = false; pesan = 'Lokasi belum diizinkan. Pilih kotanya dari daftar.'; }, { timeout: 10000, maximumAge: 300000 });
	}
</script>
<Lembar bind:buka judul="Pilih kota" penuh>
	<input class="polos" type="search" placeholder="Cari kota atau kabupaten" aria-label="Cari kota atau kabupaten" bind:value={q} />
	<div class="baris bungkus" style="gap:8px"><button type="button" class="chip" disabled={mencari} onclick={lokasi}><Icon n="bidik" s={16} />{mencari ? 'Mencari…' : 'Pakai lokasiku'}</button><button type="button" class="chip" aria-pressed={!kota} onclick={() => pilih(null)}>Seluruh Indonesia</button></div>
	{#if pesan}<p class="pesan awas kecil" role="status">{pesan}</p>{/if}
	<ul>{#each hasil as k (k.name)}<li><button type="button" aria-current={kota?.name === k.name ? 'true' : undefined} onclick={() => pilih(k)}><b class="mulur">{k.name}</b><span class="mini redup">{k.n.toLocaleString('id-ID')} kafe</span>{#if kota?.name === k.name}<Icon n="centang" s={18} w={3} />{/if}</button></li>{:else}<li class="redup" style="padding:12px 6px">{semua.length ? 'Tidak ketemu. Coba nama lain.' : pesan ? '' : 'Memuat kota…'}</li>{/each}</ul>
</Lembar>
<style>
	ul { list-style: none; margin: 0 -6px; padding: 0; flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; }
	li button { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 50px; padding: 8px 6px; text-align: left; background: none; border: 0; border-bottom: 1.5px solid var(--garis); font-size: 15.5px; } li button:hover { background: var(--putih); }
</style>
