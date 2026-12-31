<script lang="ts">
	import Icon from '#lib/ui/Icon.svelte';
	let { data } = $props();
	import Sosmed from '#lib/ui/Sosmed.svelte';
	import { ambilGambar } from '#lib/ui/ambilGambar.ts';
	import { onMount } from 'svelte';
	let tersalin = $state(false), info = $state('');
	const kartu = $derived(`/a/${data.code}/kartu`);
	// Diambil lebih dulu supaya menu berbagi langsung terbuka saat diketuk.
	const gambar = ambilGambar((u) => [`${kartu}?jenis=${u}`, `ngubar-${data.code}-${u}.png`]);
	onMount(gambar.siapkan);
	async function salin() { try { await navigator.clipboard.writeText(data.link); tersalin = true; setTimeout(() => (tersalin = false), 2500); } catch { info = 'Tidak bisa menyalin otomatis. Tekan lama tautannya.'; } }
</script>
<svelte:head><title>Bagikan ajakan</title></svelte:head>
<div class="latar"><main>
	<div class="baris"><a class="ikon" href="/a/{data.code}" aria-label="Tutup"><Icon n="tutup" /></a><div><h1>{data.baru ? 'Ajakanmu sudah terbit' : 'Bagikan ajakan'}</h1><p class="kecil" style="font-weight:600">Kirim kartunya ke teman atau medsos.</p></div></div>
	<img class="k" src={kartu} alt="Kartu ajakan ngopi di {data.kafe}" width="1080" height="1350" />
	<div class="panel">
		<Sosmed buat={gambar.ambil} salin={(u) => (u === 'story' ? data.link : `${data.teks}\n${data.link}`)} link={data.link} teks={data.teks} />
		<button class="btn penuh" onclick={salin}><Icon n="tautan" />{tersalin ? 'Tautan tersalin' : 'Salin tautan'}</button>
		<p class="mini redup" style="text-align:center">{data.link}</p>
		{#if info}<p class="pesan awas" role="status">{info}</p>{/if}
		<a class="teks" style="align-self:center" href="/a/{data.code}">Lihat ajakan</a>
	</div>
</main></div>
<style>
	.latar { flex: 1; background: var(--hijau); } main { max-width: 480px; margin: 0 auto; padding: calc(16px + env(safe-area-inset-top)) 16px 24px; display: flex; flex-direction: column; gap: 14px; } h1, h1 + p { color: #fff; } h1 { font-size: 20px; } .ikon { color: var(--tinta); }
	.k { width: min(100%, 380px); height: auto; margin: 0 auto; border-radius: 16px; } .panel { background: var(--latar); border: var(--b); border-radius: 22px; padding: 16px; display: flex; flex-direction: column; gap: 12px; }
	@media (min-width: 900px) {
		.latar { display: flex; align-items: center; } main { max-width: 1040px; width: 100%; display: grid; grid-template-columns: minmax(0, 1fr) 440px; gap: 24px 56px; align-items: center; padding: clamp(14px, 3dvh, 32px) 24px; } main > :first-child { grid-column: 2; align-self: end; } h1 { font-size: 30px; }
		.k { grid-column: 1; grid-row: 1 / span 2; width: auto; max-width: 100%; height: min(calc(100dvh - var(--head) - 2 * clamp(14px, 3dvh, 32px)), 680px); } .panel { align-self: start; padding: clamp(14px, 2.6dvh, 22px); box-shadow: var(--bayang); }
	}
</style>
