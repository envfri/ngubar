<script lang="ts">
	import { onMount } from 'svelte';
	import { refreshAll } from '$app/navigation';
	import { onLive } from './live.svelte.ts';
	import { hariRelatif, jam, lalu } from '../shared/time.ts';
	import type { Ruang } from '../server/ruang.ts';
	let { ruang, aktif = '' }: { ruang: Ruang[]; aktif?: string } = $props();
	onMount(() => onLive((e) => { if (e.type === 'pesan') refreshAll(); }));
</script>
{#each ruang as r (r.code)}<a class={['kotak baris', { aktif: r.code === aktif }]} href="/a/{r.code}/chat" aria-current={r.code === aktif ? 'page' : undefined}><span class="mulur"><b class="satu">{r.kafe}</b><span class="kecil redup satu">{r.isi}</span><span class="mini redup">{hariRelatif(r.startsAt, r.tz)} {jam(r.startsAt, r.tz)} {r.tz}</span></span><span class="kanan"><span class="mini redup">{lalu(r.at)}</span>{#if r.unread && r.code !== aktif}<br /><span class="tanda kuning">{r.unread}</span>{/if}</span></a>{/each}
<style>a { text-decoration: none; } .satu { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .mulur { min-width: 0; } .kanan { text-align: right; white-space: nowrap; } .aktif { background: #fff3d6; box-shadow: var(--bayang); }</style>
