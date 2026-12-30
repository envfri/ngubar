<script lang="ts">
	import { ALASAN_LABEL, type Alasan } from '#lib/shared/filter.ts';
	import { LAPORAN } from '#lib/shared/rules.ts';
	import { hari, lalu } from '#lib/shared/time.ts';
	let { data } = $props();
</script>
<svelte:head><title>Laporan · Admin</title></svelte:head>
<div class="baris antara bungkus"><h1>Laporan & moderasi</h1><div class="baris"><a class="chip" href="?" aria-current={data.s === 'menunggu' ? 'page' : undefined}>Menunggu</a><a class="chip" href="?status=selesai" aria-current={data.s === 'selesai' ? 'page' : undefined}>Selesai</a></div></div>
{#if data.rows.length}<div class="tbl"><table><thead><tr><th scope="col">Masuk</th><th scope="col">Dilaporkan</th><th scope="col">Alasan</th><th scope="col">Ajakan</th><th scope="col">Riwayat</th><th scope="col"><span class="sr">Tindakan</span></th></tr></thead><tbody>
	{#each data.rows as r (r.id)}<tr><td>{lalu(r.at)}</td><th scope="row"><a href="/admin/pengguna/{r.orang.id}">{r.orang.nama}, {r.orang.umur}</a><br /><span class="mini redup">{r.orang.linkedin ? 'LinkedIn tertaut' : 'Google saja'}</span></th><td style="max-width:300px"><span class={['tanda', r.severe ? 'merah' : 'ungu']}>{LAPORAN[r.category]?.label ?? r.category}</span>{#if r.detail}<p class="kecil" style="margin-top:6px">{r.detail}</p>{/if}</td><td>{r.kafe ?? '–'}{#if r.kapan}<br /><span class="mini redup">{hari(r.kapan)}</span>{/if}</td><td>{r.n} laporan<br /><span class="mini redup">{r.w} sanksi</span></td><td>{#if r.status === 'open'}<a class="btn kecil utama" href="/admin/laporan/{r.id}">Tinjau</a>{:else}<span class="mini">{r.resolution}</span>{/if}</td></tr>{/each}
</tbody></table></div>{:else}<p class="putus">{data.s === 'menunggu' ? 'Tidak ada laporan yang menunggu.' : 'Belum ada laporan yang selesai.'}</p>{/if}
<section class="kotak tumpuk"><h2>Pesan yang ditahan otomatis</h2><p class="kecil redup">Pengirim melihat peringatan dulu. Angka disamarkan di sini.</p>{#each data.held as h (h.id)}<div class="atur"><span class="mulur">“{h.excerpt}”<small><a href="/admin/pengguna/{h.orang.id}">{h.orang.nama}</a> · {lalu(h.at)} · {h.sent ? 'tetap dikirim' : 'tidak jadi dikirim'}</small></span><span>{h.reasons.map((x) => ALASAN_LABEL[x as Alasan]).join(', ')}</span></div>{:else}<p class="redup">Belum ada.</p>{/each}</section>
