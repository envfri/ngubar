<script lang="ts">
	import Kosong from '#lib/ui/Kosong.svelte';
	import { onMount } from 'svelte';
	import { refreshAll } from '$app/navigation';
	import { onLive } from '#lib/ui/live.svelte.ts';
	import { hariRelatif, jam, lalu } from '#lib/shared/time.ts';
	let { data } = $props();
	onMount(() => onLive((e) => { if (e.type === 'pesan') refreshAll(); }));
</script>
<svelte:head><title>Chat · {data.situs.nama}</title></svelte:head>
<main class="halaman"><h1>Chat</h1>
	{#each data.ruang as r (r.code)}<a class="kotak baris" style="text-decoration:none" href="/a/{r.code}/chat"><span class="mulur"><b>{r.kafe}</b><br /><span class="kecil redup satu">{r.isi}</span><span class="mini redup">{hariRelatif(r.startsAt)} {jam(r.startsAt)}</span></span><span style="text-align:right"><span class="mini redup">{lalu(r.at)}</span><br />{#if r.unread}<span class="tanda kuning">{r.unread}</span>{/if}</span></a>
	{:else}<Kosong gambar="chat"><p>Chat muncul di sini setelah kamu gabung atau ada yang gabung ajakanmu.</p><a class="btn utama" href="/">Lihat peta</a></Kosong>{/each}
</main>
<style>.satu { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; } .mulur { min-width: 0; }</style>
