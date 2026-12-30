<script lang="ts">
	import type { Snippet } from 'svelte';
	/** Kotak untuk halaman yang belum ada isinya. Gambarnya dibuat oleh scripts/merek.mjs. */
	let { gambar, children }: { gambar: 'peta' | 'ajakan' | 'chat' | 'kabar'; children: Snippet } = $props();
</script>
<div class="putus tumpuk k"><img src="/ilustrasi/{gambar}.svg" alt="" width="200" height="142" />{@render children()}</div>
<style>.k { padding: 20px 16px; } img { align-self: center; max-width: 100%; height: auto; }</style>
