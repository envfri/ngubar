<script lang="ts">
	import Icon from './Icon.svelte';
	let { u, pendek = false }: { u: { linkedin: boolean; namaCocok: boolean }; pendek?: boolean } = $props();
</script>
{#if u.linkedin}
	<span class="t"><Icon n="perisai" s={14} w={2.4} />LinkedIn tertaut{u.namaCocok && !pendek ? ' · nama cocok' : ''}</span>
{:else}
	<span class="t g">Akun Google</span>
{/if}
<style>
	.t { display: inline-flex; align-items: center; gap: 4px; font-size: 12.5px; font-weight: 700; color: var(--hijau); }
	.g { color: var(--redup); }
</style>
