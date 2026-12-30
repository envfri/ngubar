<script lang="ts">
	import { refreshAll } from '$app/navigation';
	import { LAPORAN } from '#lib/shared/rules.ts';
	import Lembar from './Lembar.svelte';
	let { buka = $bindable(false), orang, kode = null }: { buka?: boolean; orang: { id: string; nama: string }; kode?: string | null } = $props();
	let kategori = $state(''), detail = $state(''), blokir = $state(true), hasil = $state<{ ok: boolean; message: string } | null>(null), sibuk = $state(false);
	async function kirim(e: SubmitEvent) {
		e.preventDefault(); sibuk = true;
		try {
			const r = await fetch('/api/lapor', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ userId: orang.id, kategori, detail, kode, blokir }) });
			hasil = await r.json();
			if (hasil?.ok && blokir) refreshAll();
		} catch { hasil = { ok: false, message: 'Laporan belum terkirim. Periksa koneksi, lalu coba lagi.' }; }
		sibuk = false;
	}
</script>
<Lembar bind:buka judul="Laporkan {orang.nama}">
	{#if hasil?.ok}
		<p class="pesan oke">{hasil.message}</p>
		<button class="btn utama" onclick={() => (buka = false)}>Selesai</button>
	{:else}
		<form class="tumpuk" onsubmit={kirim}>
			<fieldset><legend class="sr">Alasan</legend>
				{#each Object.entries(LAPORAN) as [k, v] (k)}<label class="centang"><input type="radio" name="kategori" value={k} bind:group={kategori} required />{v.label}</label>{/each}
			</fieldset>
			<label class="isian">Ceritakan singkat (opsional)<textarea rows="3" maxlength="1000" bind:value={detail}></textarea></label>
			<label class="centang"><input type="checkbox" bind:checked={blokir} />Blokir juga. Kalian tidak akan saling melihat ajakan.</label>
			{#if hasil}<p class="pesan salah" role="alert">{hasil.message}</p>{/if}
			<p class="mini redup">Dalam bahaya sekarang? Hubungi <a href="tel:110">110</a> atau <a href="tel:112">112</a>.</p>
			<button class="btn utama" disabled={sibuk}>Kirim laporan</button>
		</form>
	{/if}
</Lembar>
<style>fieldset { border: 0; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 10px; }</style>
