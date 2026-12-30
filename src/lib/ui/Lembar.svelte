<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';
	let { buka = $bindable(false), judul, children }: { buka?: boolean; judul: string; children: Snippet } = $props();
	let d: HTMLDialogElement;
	$effect(() => { if (buka && !d.open) d.showModal(); else if (!buka && d.open) d.close(); });
</script>
<dialog bind:this={d} onclose={() => (buka = false)} onclick={(e) => { if (e.target === d) buka = false; }} aria-label={judul}>
	<div class="isi">
		<div class="baris antara"><h2>{judul}</h2><button type="button" class="ikon" aria-label="Tutup" onclick={() => (buka = false)}><Icon n="tutup" /></button></div>
		{#if buka}{@render children()}{/if}
	</div>
</dialog>
<style>
	dialog { border: var(--b); border-radius: 22px; padding: 0; width: min(440px, calc(100vw - 24px)); max-height: 86dvh; background: var(--latar); color: inherit; box-shadow: 0 6px 0 var(--tinta); }
	dialog::backdrop { background: rgba(19, 35, 28, 0.55); }
	.isi { padding: 18px; display: flex; flex-direction: column; gap: 14px; }
	@media (max-width: 640px) { dialog { margin: auto auto 12px; } }
</style>
