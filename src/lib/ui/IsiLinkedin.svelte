<script lang="ts">
	import { refreshAll } from '$app/navigation';
	import { untrack } from 'svelte';
	import { bacaLinkedin, urlLinkedin } from '../shared/linkedin.ts';
	/** nama hanya diisi saat memperbaiki data yang ditolak. */
	let { nilai = '', nama = null, tombol = 'Simpan' }: { nilai?: string; nama?: string | null; tombol?: string } = $props();
	let isi = $state(untrack(() => nilai)), n = $state(untrack(() => nama ?? '')), salah = $state(''), ok = $state(''), sibuk = $state(false);
	const u = $derived(bacaLinkedin(isi));
	async function simpan(e: Event) {
		e.preventDefault(); salah = ok = ''; sibuk = true;
		try {
			const r = await fetch('/api/linkedin', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ linkedin: isi, ...(nama === null ? {} : { nama: n }) }) }), j = await r.json();
			if (j.ok) { ok = j.message; isi = j.linkedin; await refreshAll(); } else salah = j.message;
		} catch { salah = 'Belum tersimpan. Periksa koneksimu.'; }
		sibuk = false;
	}
</script>
<form class="tumpuk" style="gap:10px" onsubmit={simpan}>
	{#if nama !== null}<label class="isian">Nama lengkap<input bind:value={n} autocomplete="name" required maxlength="80" /><span class="bantu">Samakan dengan nama di LinkedIn.</span></label>{/if}
	<label class="isian">Username LinkedIn<input bind:value={isi} placeholder="Cek username LinkedIn-mu" autocapitalize="none" autocomplete="off" spellcheck="false" required maxlength="200" aria-invalid={!!salah} />
		<span class="bantu">{#if u}Periksa: <a href={urlLinkedin(u)} target="_blank" rel="noopener noreferrer">linkedin.com/in/{u}</a>{:else}Bagian akhir alamat profilmu: linkedin.com/in/<b>username</b>. Boleh tempel tautannya.{/if}</span></label>
	{#if salah}<p class="pesan salah" role="alert">{salah}</p>{/if}{#if ok}<p class="pesan oke" role="status">{ok}</p>{/if}
	<button class="btn utama" disabled={sibuk || !isi.trim()}>{tombol}</button>
</form>
