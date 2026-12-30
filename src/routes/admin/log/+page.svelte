<script lang="ts">
	import { hariLengkap, jam } from '#lib/shared/time.ts';
	let { data } = $props();
</script>
<svelte:head><title>Log audit · Admin</title></svelte:head>
<h1>Log audit</h1>
<form class="baris bungkus"><input class="polos" style="max-width:320px" type="search" name="q" value={data.q} placeholder="Tindakan, target, atau nama" aria-label="Cari log" /><button class="btn">Cari</button></form>
{#if data.rows.length}<div class="tbl"><table><thead><tr><th scope="col">Waktu</th><th scope="col">Siapa</th><th scope="col">Tindakan</th><th scope="col">Target</th><th scope="col">Rincian</th></tr></thead><tbody>{#each data.rows as r (r.id)}<tr><td style="white-space:nowrap">{hariLengkap(r.at)} {jam(r.at)}</td><td>{r.nama}</td><th scope="row">{r.action}</th><td class="mini" style="overflow-wrap:anywhere">{r.target}</td><td class="mini" style="overflow-wrap:anywhere">{r.detail}</td></tr>{/each}</tbody></table></div>{:else}<p class="putus">Belum ada catatan.</p>{/if}
<div class="baris">{#if data.hal > 1}<a class="btn kecil" href="?q={encodeURIComponent(data.q)}&hal={data.hal - 1}">Sebelumnya</a>{/if}{#if data.lanjut}<a class="btn kecil" href="?q={encodeURIComponent(data.q)}&hal={data.hal + 1}">Berikutnya</a>{/if}</div>
