<script lang="ts">
	import DaftarChat from '#lib/ui/DaftarChat.svelte';
	import RuangChat from '#lib/ui/RuangChat.svelte';
	let { data } = $props();
</script>
<svelte:head><title>Chat · {data.kafe}</title></svelte:head>
<div class="dua-panel">
	<aside class="hanya-desktop"><h2>Chat</h2><DaftarChat ruang={data.ruang} aktif={data.code} /></aside>
	{#key data.code}<RuangChat {data} />{/key}
</div>
