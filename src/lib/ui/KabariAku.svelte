<script lang="ts">
	import { refreshAll } from '$app/navigation';
	import Icon from './Icon.svelte';
	import Lembar from './Lembar.svelte';
	let { buka = $bindable(false) }: { buka?: boolean } = $props();
	type A = { area: string; city: string; n: number };
	let semua = $state<A[]>([]), pilih = $state<string[]>([]), maks = $state(10), muat = $state(false), sibuk = $state(false), pesan = $state(''), selesai = $state(false), push = $state(true);
	const k = (a: A) => `${a.area}|${a.city}`, kota = $derived([...new Set(semua.map((a) => a.city))]);
	$effect(() => { if (buka && !semua.length && !muat) ambil(); if (!buka) { selesai = false; pesan = ''; } });
	async function ambil() {
		muat = true;
		try { const j = await (await fetch('/api/area')).json(); semua = j.semua; pilih = j.pilih; maks = j.maks; } catch { pesan = 'Daftar area belum bisa dimuat. Coba lagi.'; }
		muat = false;
	}
	const ganti = (x: string) => { pesan = ''; if (pilih.includes(x)) pilih = pilih.filter((y) => y !== x); else if (pilih.length < maks) pilih = [...pilih, x]; else pesan = `Paling banyak ${maks} area.`; };
	async function simpan() {
		sibuk = true; pesan = '';
		try {
			const j = await (await fetch('/api/area', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pilih }) })).json();
			if (j.ok) { push = 'Notification' in window && Notification.permission === 'granted'; selesai = true; refreshAll(); } else pesan = j.message;
		} catch { pesan = 'Belum tersimpan. Periksa koneksimu.'; }
		sibuk = false;
	}
</script>
<Lembar bind:buka judul="Kabari aku">
	{#if selesai}
		<p class="pesan oke" role="status">{pilih.length ? `Siap. Kami kabari kalau ada ajakan baru di ${pilih.map((x) => x.split('|')[0]).join(', ')}.` : 'Kabar area dimatikan.'}</p>
		{#if pilih.length && !push}<p class="kecil">Supaya kabarnya sampai walau aplikasi ditutup, <a href="/akun">nyalakan notifikasi</a> di perangkat ini.</p>{/if}
		<button class="btn utama" onclick={() => (buka = false)}>Selesai</button>
	{:else}
		<p>Pilih area yang sering kamu datangi. Kamu dikabari kalau ada ajakan baru yang bisa kamu ikuti.</p>
		<div class="area" aria-busy={muat}>
			{#each kota as c (c)}
				{#if kota.length > 1}<h3>{c}</h3>{/if}
				<div class="baris bungkus" style="gap:8px">{#each semua.filter((a) => a.city === c) as a (k(a))}<button type="button" class="chip" aria-pressed={pilih.includes(k(a))} onclick={() => ganti(k(a))}>{#if pilih.includes(k(a))}<Icon n="centang" s={14} w={3} />{/if}{a.area}</button>{/each}</div>
			{:else}<p class="redup">{muat ? 'Memuat area…' : 'Belum ada area.'}</p>{/each}
		</div>
		{#if pesan}<p class="salah" role="alert">{pesan}</p>{/if}
		<button class="btn utama" disabled={sibuk || muat} onclick={simpan}>{pilih.length ? `Kabari aku di ${pilih.length} area` : 'Simpan'}</button>
		<p class="mini redup">Yang disimpan hanya nama areanya, bukan lokasimu.</p>
	{/if}
</Lembar>
<style>.area { display: flex; flex-direction: column; gap: 10px; max-height: 44dvh; overflow-y: auto; margin: 0 -4px; padding: 4px; }</style>
