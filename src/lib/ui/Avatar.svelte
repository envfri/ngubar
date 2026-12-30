<script lang="ts">
	let { u, s = 40 }: { u: { inisial: string; avatar: string | null; id?: string }; s?: number } = $props();
	const W = ['#D7E9F7', '#CDE3CD', '#F7D9D9', '#E4DAF5', '#FFE3A6'];
	const bg = $derived(W[[...(u.id ?? u.inisial)].reduce((n, c) => n + c.charCodeAt(0), 0) % W.length]);
</script>
<span class="av" style:width="{s}px" style:height="{s}px" style:font-size="{Math.round(s * 0.35)}px" style:background={bg} aria-hidden="true">
	{#if u.avatar}<img src={u.avatar} alt="" width={s} height={s} loading="lazy" />{:else}{u.inisial}{/if}
</span>
<style>
	.av { flex: none; display: inline-flex; align-items: center; justify-content: center; border-radius: 50%; border: var(--b); font-weight: 800; overflow: hidden; }
	img { width: 100%; height: 100%; object-fit: cover; }
</style>
