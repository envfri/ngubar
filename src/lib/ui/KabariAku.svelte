<script lang="ts">
	import { refreshAll } from '$app/navigation';
	import Icon from './Icon.svelte';
	import { untrack } from 'svelte';
	import { teksTempat } from '../shared/rules.ts';
	import { bacaKota } from './kota.ts';
	import Lembar from './Lembar.svelte';
	let { buka = $bindable(false) }: { buka?: boolean } = $props();
	type A = { area: string; city: string; n: number };
	let daftar = $state.raw<string[]>([]), kota = $state(''), area = $state.raw<A[]>([]), pilih = $state<string[]>([]), maks = $state(10), muat = $state(false), sibuk = $state(false), pesan = $state(''), selesai = $state(false), push = $state(true);
	const k = (a: A) => `${a.area}|${a.city}`;
	/** Kafe tanpa data kecamatan dikelompokkan dengan nama kotanya. */
	const nama = (a: A) => (a.area !== a.city ? a.area : area.length > 1 ? `${a.city} lainnya` : `Seluruh ${a.city}`);
	$effect(() => { if (buka && !daftar.length && !muat) untrack(ambil); if (!buka) { selesai = false; pesan = ''; } });
	async function ambil() {
		muat = true;
		try { const j = await (await fetch('/api/area')).json(); daftar = j.kota; pilih = j.pilih; maks = j.maks; const k = pilih[0]?.split('|')[1] ?? bacaKota()?.name ?? 'Jakarta Selatan'; kota = daftar.includes(k) ? k : (daftar[0] ?? ''); if (kota) await ambilArea(); } catch { pesan = 'Daftar area belum bisa dimuat. Coba lagi.'; }
		muat = false;
	}
	async function ambilArea() {
		const k = kota; pesan = '';
		try { const j = await (await fetch(`/api/area?kota=${encodeURIComponent(k)}`)).json(); if (k === kota) area = j.area; } catch { pesan = 'Daftar area belum bisa dimuat. Coba lagi.'; }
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
			{#if pilih.length}<div class="baris bungkus" style="gap:8px">{#each pilih as x (x)}{const [a, c] = $derived(x.split('|'))}<button type="button" class="chip" aria-pressed="true" aria-label="Hapus {teksTempat(a, c)}" onclick={() => ganti(x)}>{teksTempat(a, c)}<Icon n="tutup" s={14} w={3} /></button>{/each}</div>{/if}
			{#if daftar.length}<label class="isian">Kota<select class="polos" bind:value={kota} onchange={ambilArea}>{#each daftar as c (c)}<option>{c}</option>{/each}</select></label>
			<div class="baris bungkus" style="gap:8px">{#each area.filter((a) => !pilih.includes(k(a))) as a (k(a))}<button type="button" class="chip" onclick={() => ganti(k(a))}>{nama(a)}</button>{/each}</div>
			{:else}<p class="redup">{muat ? 'Memuat area…' : 'Belum ada area.'}</p>{/if}
		</div>
		{#if pesan}<p class="salah" role="alert">{pesan}</p>{/if}
		<button class="btn utama" disabled={sibuk || muat} onclick={simpan}>{pilih.length ? `Kabari aku di ${pilih.length} area` : 'Simpan'}</button>
		<p class="mini redup">Yang disimpan hanya nama areanya, bukan lokasimu.</p>
	{/if}
</Lembar>
<style>.area { display: flex; flex-direction: column; gap: 10px; max-height: 44dvh; overflow-y: auto; margin: 0 -4px; padding: 4px; }</style>
