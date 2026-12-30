<script lang="ts">
	import DaftarChat from '#lib/ui/DaftarChat.svelte';
	import Kosong from '#lib/ui/Kosong.svelte';
	let { data } = $props();
</script>
<svelte:head><title>Chat · {data.situs.nama}</title></svelte:head>
{#if data.ruang.length}
	<div class="dua-panel"><main class="daftar"><h1>Chat</h1><DaftarChat ruang={data.ruang} /></main>
		<div class="hanya-desktop pilih"><img src="/ilustrasi/chat.svg" alt="" width="240" height="170" /><p>Pilih chat di sebelah kiri.</p></div></div>
{:else}<main class="halaman"><h1>Chat</h1><Kosong gambar="chat"><p>Chat muncul di sini setelah kamu gabung atau ada yang gabung ajakanmu.</p><a class="btn utama" href="/">Lihat peta</a></Kosong></main>{/if}
<style>
	.daftar { padding: 18px 16px 32px; display: flex; flex-direction: column; gap: 16px; } .pilih { flex: 1; flex-direction: column; align-items: center; justify-content: center; gap: 12px; color: var(--redup); font-weight: 600; }
	@media (min-width: 900px) { .daftar { width: 380px; flex: none; overflow-y: auto; border-right: var(--b); gap: 10px; } .pilih { display: flex; } }
</style>
