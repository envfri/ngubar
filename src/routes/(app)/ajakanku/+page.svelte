<script lang="ts">
	import Kosong from '#lib/ui/Kosong.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import { hariRelatif, rentang } from '#lib/shared/time.ts';
	let { data } = $props();
</script>
<svelte:head><title>Ajakanku · {data.situs.nama}</title></svelte:head>
{#snippet item(a: (typeof data.nanti)[number], lalu: boolean)}
	<a class="kotak baris it" href="/a/{a.code}"><span class="mulur"><b>{a.place.name}</b><br /><span class="kecil redup" style="font-weight:600">{hariRelatif(a.startsAt, a.place.tz)} · {rentang(a.startsAt, a.endsAt, a.place.tz)}</span><br />
		<span class="baris bungkus" style="gap:6px;margin-top:6px"><span class="tanda">{a.isHost ? 'Kamu host' : `Host ${a.host.nama}`}</span>{#if a.status === 'cancelled' || a.status === 'removed'}<span class="tanda merah">Dibatalkan</span>{:else if a.myStatus === 'pending'}<span class="tanda ungu">Menunggu host</span>{:else if a.myStatus === 'waiting'}<span class="tanda ungu">Daftar tunggu</span>{:else if !lalu}<span class="tanda kuning">{a.guests - a.left} dari {a.guests} tamu</span>{/if}{#if a.pending}<span class="tanda merah">{a.pending} minta gabung</span>{/if}{#if a.unread}<span class="tanda hijau">{a.unread} pesan baru</span>{/if}</span></span><Icon n="kembali" s={18} /></a>
{/snippet}
<main class={['halaman', { lebar: data.lalu.length > 0 }]}><h1>Ajakanku</h1>
	{#each data.aman as x (x.code)}<a class="kotak angkat baris" style="text-decoration:none;background:var(--hijau-muda)" href="/a/{x.code}/pulang"><Icon n="perisai" s={26} /><span class="mulur"><b>Sudah pulang aman?</b><br /><span class="kecil">Dari ngopi di {x.kafe}</span></span></a>{/each}
	<div class={{ belah2: data.lalu.length > 0, tumpuk: true }}><section class="tumpuk">{#if data.lalu.length}<h2>Akan datang</h2>{/if}
	{#each data.nanti as a (a.code)}{@render item(a, false)}{:else}<Kosong gambar="ajakan"><p>Belum ada rencana ngopi. Lihat peta atau buat ajakanmu sendiri.</p><div class="baris"><a class="btn mulur" href="/">Lihat peta</a><a class="btn utama mulur" href="/buat">Buat ajakan</a></div></Kosong>{/each}
	</section>{#if data.lalu.length}<section class="tumpuk"><h2>Sebelumnya</h2>{#each data.lalu as a (a.code)}{@render item(a, true)}{/each}</section>{/if}</div>
</main>
<style>.belah2 { gap: 26px; } @media (min-width: 900px) { .belah2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 32px; align-items: start; } } .it { text-decoration: none; } .it :global(svg) { transform: rotate(180deg); }</style>
