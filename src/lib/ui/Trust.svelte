<script lang="ts">
	import Icon from './Icon.svelte';
	let { u }: { u: { linkedin: 'dicek' | 'tunggu' | null } } = $props();
</script>
{#if u.linkedin === 'dicek'}<span class="t"><Icon n="perisai" s={14} w={2.4} />LinkedIn dicek</span>{:else if u.linkedin}<span class="t g">LinkedIn belum dicek</span>{/if}
<style>
	.t { display: inline-flex; align-items: center; gap: 4px; font-size: 12.5px; font-weight: 700; color: var(--hijau); }
	.g { color: var(--redup); }
</style>
