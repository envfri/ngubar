<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';
	/** penuh: tingginya tetap, untuk pencarian, supaya kotaknya tidak melompat saat isinya berubah. */
	let { buka = $bindable(false), judul, penuh = false, children }: { buka?: boolean; judul: string; penuh?: boolean; children: Snippet } = $props();
	let d: HTMLDialogElement;
	$effect(() => { if (buka && !d.open) d.showModal(); else if (!buka && d.open) d.close(); });
	// Papan ketik HP menutupi bagian bawah layar. Lembarnya diangkat dan dipendekkan mengikuti bagian yang masih terlihat.
	$effect(() => {
		const v = window.visualViewport;
		if (!buka || !v) return;
		const ukur = () => { d.style.setProperty('--tutup', `${Math.max(0, innerHeight - v.height - v.offsetTop)}px`); d.style.setProperty('--lihat', `${v.height}px`); };
		ukur(); v.addEventListener('resize', ukur); v.addEventListener('scroll', ukur);
		return () => { v.removeEventListener('resize', ukur); v.removeEventListener('scroll', ukur); };
	});
</script>
<dialog bind:this={d} class={{ penuh }} onclose={() => (buka = false)} onclick={(e) => { if (e.target === d) buka = false; }} aria-label={judul}>
	<div class="isi">
		<div class="baris antara"><h2>{judul}</h2><button type="button" class="ikon" aria-label="Tutup" onclick={() => (buka = false)}><Icon n="tutup" /></button></div>
		{#if buka}{@render children()}{/if}
	</div>
</dialog>
<style>
	dialog { border: var(--b); border-radius: 22px; padding: 0; width: min(440px, calc(100vw - 24px)); max-height: min(86dvh, calc(var(--lihat, 100dvh) - 24px)); background: var(--latar); color: inherit; box-shadow: 0 6px 0 var(--tinta); overscroll-behavior: contain; }
	dialog::backdrop { background: rgba(19, 35, 28, 0.55); }
	.isi { padding: 18px; display: flex; flex-direction: column; gap: 14px; }
	.penuh { height: min(640px, 86dvh); overflow: hidden; } .penuh .isi { height: 100%; }
	@media (max-width: 640px) { dialog { margin: auto auto calc(12px + var(--tutup, 0px)); } .penuh { height: calc(var(--lihat, 100dvh) - 24px); max-height: none; } }
</style>
