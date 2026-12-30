<script lang="ts">
	import { genderHost } from '#lib/shared/rules.ts';
	let { g, s = 20 }: { g: string | null; s?: number } = $props();
	const l = $derived(genderHost(g));
</script>
<!-- Bentuknya juga berbeda, jadi tetap terbaca oleh yang buta warna dan pembaca layar. -->
<span class={['g', g]} role="img" aria-label={l} title={l} style:width="{s}px" style:height="{s}px">
	<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">
		{#if g === 'cowok'}<circle cx="10" cy="14" r="5" /><path d="M14 10l5.5-5.5M14.5 4.5h5v5" />
		{:else if g === 'cewek'}<circle cx="12" cy="8.5" r="5" /><path d="M12 13.5V21M8.5 17.5h7" />
		{:else}<path d="M9 9a3 3 0 1 1 4.2 2.8c-.8.4-1.2 1-1.2 1.9M12 17.6v.1" />{/if}
	</svg>
</span>
<style>
	.g { display: inline-flex; align-items: center; justify-content: center; flex: none; border-radius: 50%; vertical-align: -0.28em; background: var(--abu); color: var(--redup); }
	.cowok { background: #d6e6ff; color: #1557c9; } .cewek { background: #ffd9ea; color: #c01769; }
	svg { width: 76%; height: 76%; }
</style>
