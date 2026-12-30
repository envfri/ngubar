<script lang="ts">
	import Kosong from '#lib/ui/Kosong.svelte';
	import { onMount } from 'svelte';
	import { invalidate } from '$app/navigation';
	import { lalu } from '#lib/shared/time.ts';
	let { data } = $props();
	onMount(() => { invalidate('app:lencana'); });
</script>
<svelte:head><title>Notifikasi · {data.situs.nama}</title></svelte:head>
<main class="halaman baca"><h1>Notifikasi</h1>
	{#each data.n as x (x.id)}<a class={['kotak', { angkat: x.baru }]} href={x.url} style="text-decoration:none" data-sveltekit-reload={x.url.startsWith('/admin') || undefined}><span class="baris antara"><b class="mulur">{x.title}</b>{#if x.baru}<span class="tanda kuning">Baru</span>{/if}</span><p class="kecil">{x.body}</p><span class="mini redup">{lalu(x.at)}</span></a>
	{:else}<Kosong gambar="kabar"><p>Belum ada kabar. Notifikasi muncul saat ada yang gabung, pengingat, atau perubahan ajakan.</p></Kosong>{/each}
</main>
