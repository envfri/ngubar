<script lang="ts">
	import { enhance } from '$app/forms';
	import Avatar from '#lib/ui/Avatar.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import Lapor from '#lib/ui/Lapor.svelte';
	import Trust from '#lib/ui/Trust.svelte';
	import { bulan, hari } from '#lib/shared/time.ts';
	let { data } = $props();
	let tab = $state<'host' | 'kafe' | 'orang'>('host'), lapor = $state(false);
	const r = $derived(data.riwayat);
</script>
<svelte:head><title>{data.u.nama} · {data.situs.nama}</title></svelte:head>
<div class="atasan"><div class="dl">
	<div class="baris antara"><button class="ikon" onclick={() => history.back()} aria-label="Kembali"><Icon n="kembali" /></button>{#if data.sendiri}<a class="btn kecil" href="/akun">Ubah profil</a>{:else}<button class="ikon" aria-label="Laporkan" onclick={() => (lapor = true)}><Icon n="bendera" /></button>{/if}</div>
	<div class="baris" style="gap:14px"><Avatar u={data.u} s={76} /><div><h1>{data.u.nama}, {data.u.umur}</h1><p class="kecil" style="font-weight:700">{data.u.city ? `${data.u.city} · ` : ''}gabung sejak {bulan(data.u.sejak)}</p><span class="tr"><Trust u={data.u} />{#if data.linkedin}<a class="mini tebal" href={data.linkedin} target="_blank" rel="noopener noreferrer">Buka LinkedIn</a>{/if}</span></div></div>
	{#if data.u.bio}<section class="kotak tumpuk" style="gap:4px"><h2 class="kecil redup">Siapa {data.u.id === data.saya?.id ? 'kamu' : data.u.nama.replace(/ \S+$/, '')}?</h2><p style="font-weight:600">{data.u.bio}</p></section>{:else if data.u.id === data.saya?.id}<a class="btn kecil" style="align-self:flex-start" href="/akun#profil">Tulis siapa kamu</a>{/if}
</div></div>
<div class="angka"><div><b>{r.stats.host}</b>kali host</div><div><b>{r.stats.join}</b>kali gabung</div><div><b>{r.stats.cafe}</b>kafe</div><div><b>{r.stats.known ? `${r.stats.present}/${r.stats.known}` : '–'}</b>datang</div></div>
<main class="halaman lebar">
	<div class="tiga" role="tablist" aria-label="Riwayat">{#each [['host', 'Di-host'], ['kafe', 'Dikunjungi'], ['orang', 'Ngopi bareng']] as [k, l] (k)}<button role="tab" aria-selected={tab === k} onclick={() => (tab = k as typeof tab)}>{l}</button>{/each}</div>
	<div class="kartu">{#if tab === 'host'}{#each r.hosted as h (h.code)}<a class="kotak baris rw" href="/a/{h.code}"><span class="cap"><Icon n="cangkir" /></span><span class="mulur"><b>{h.place}</b><br /><span class="mini redup">{h.area ? `${h.area} · ` : ''}{hari(h.at, h.tz)}</span></span><span class="tanda">{h.guests} tamu</span></a>{:else}<p class="putus">Belum pernah menjadi host.</p>{/each}
	{:else if tab === 'kafe'}{#if r.cafes.length}<a class="btn utama" href="/u/{data.u.id}/paspor"><Icon n="cangkir" />Lihat paspor kafe</a>{/if}{#each r.cafes as c (c.id)}<div class="kotak baris rw"><span class="cap"><Icon n="pin" /></span><span class="mulur"><b>{c.place}</b><br /><span class="mini redup">Terakhir {hari(c.last)}</span></span><span class="tanda">{c.n} kali</span></div>{:else}<p class="putus">Belum ada kafe yang dikunjungi.</p>{/each}
	{:else}{#each r.friends as f (f.user.id)}<a class="kotak baris rw" href="/u/{f.user.id}"><Avatar u={f.user} s={42} /><span class="mulur"><b>{f.user.nama}, {f.user.umur}</b><br /><span class="mini redup">Terakhir di {f.place}</span></span><span class="tanda">{f.n} kali</span></a>{:else}<p class="putus">Belum pernah ngopi bareng siapa pun di sini.</p>{/each}{/if}</div>
	<p class="mini redup">Riwayat baru muncul setelah ajakan selesai, jadi posisi seseorang tidak bisa dilacak saat itu juga.</p>
	{#if !data.sendiri}<form method="POST" action={data.diblokir ? '?/buka' : '?/blokir'} {@attach enhance()}><button class="btn kecil"><Icon n="blokir" s={16} />{data.diblokir ? 'Buka blokir' : `Blokir ${data.u.nama}`}</button></form>{/if}
</main>
{#if !data.sendiri}<Lapor bind:buka={lapor} orang={data.u} />{/if}
<style>
	.kartu { display: grid; gap: 14px; } .kartu > :global(.btn) { grid-column: 1 / -1; }
	.atasan { background: var(--kuning); border-bottom: var(--b); } .dl { max-width: 1160px; margin: 0 auto; padding: calc(clamp(10px, 1.9dvh, 16px) + env(safe-area-inset-top)) 16px clamp(12px, 2.1dvh, 18px); display: flex; flex-direction: column; gap: clamp(8px, 1.6dvh, 14px); } .tr { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 2px 10px; margin-top: 4px; padding: 3px 10px; background: var(--putih); border: 1.5px solid var(--tinta); border-radius: 10px; }
	.angka { width: 100%; background: var(--putih); border-bottom: var(--b); display: flex; justify-content: center; } .angka div { flex: 1; max-width: 140px; padding: clamp(6px, 1.3dvh, 12px) 4px; text-align: center; font-size: 12.5px; font-weight: 600; color: var(--redup); } .angka div + div { border-left: 1.5px solid var(--garis); } .angka b { display: block; font-size: 19px; line-height: 1.2; color: var(--tinta); }
	.tiga { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; } .tiga button { min-height: 44px; background: var(--putih); border: var(--b); border-radius: var(--r); font-size: 13.5px; font-weight: 800; } .tiga [aria-selected='true'] { background: var(--tinta); color: var(--kuning); }
	.rw { padding: 12px; text-decoration: none; line-height: 1.35; } .cap { width: 42px; height: 42px; border-radius: 12px; background: #ffe3a6; border: var(--b); display: grid; place-items: center; flex: none; }
	@media (min-width: 900px) { .dl { max-width: 1160px; padding: clamp(12px, 2.6dvh, 24px) 24px clamp(14px, 2.8dvh, 26px); position: relative; } .dl > :first-child { position: absolute; left: 24px; right: 24px; } .dl > :nth-child(2) { padding: 0 60px; } .angka { padding: 0 max(24px, calc(50% - 556px)); justify-content: flex-start; } .angka div { padding: clamp(8px, 1.6dvh, 14px) 8px; max-width: 170px; } .tiga { width: 560px; } .kartu { grid-template-columns: repeat(2, minmax(0, 1fr)); } .kartu > :global(.btn) { justify-self: start; } }
</style>
