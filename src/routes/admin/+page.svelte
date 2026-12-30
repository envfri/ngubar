<script lang="ts">
	import { enhance } from '$app/forms';
	import { lalu, hari } from '#lib/shared/time.ts';
	let { data } = $props();
	const r = $derived(data.r), GB = (n: number) => (n > 1e9 ? `${(n / 1e9).toFixed(1).replace('.', ',')} GB` : n >= 1e6 ? `${Math.round(n / 1e6)} MB` : `${Math.ceil(n / 1e3)} KB`), maks = $derived(Math.max(1, ...data.tren.map((x) => x.n)));
	const kartu = $derived([
		['Laporan menunggu', r.laporan, r.tertua ? `Tertua ${lalu(r.tertua)}` : 'Tidak ada antrean'], ['Ajakan aktif', r.aktif, `${r.aktif_isi} sudah ada yang gabung`], ['Tidak datang, 7 hari', r.hadir + r.absen ? `${Math.round((r.absen / (r.hadir + r.absen)) * 100)}%` : '–', `${r.absen} dari ${r.hadir + r.absen} kehadiran tercatat`], ['Pengguna', r.pengguna, `${r.baru7} baru dalam 7 hari · ${r.harian} aktif 24 jam`], ['Ajakan selesai, 7 hari', r.selesai7, 'Termasuk yang tanpa tamu'], ['Pesan ditahan, 7 hari', r.ditahan7, 'Nomor HP, tautan, uang']
	] as const);
</script>
<svelte:head><title>Ringkasan · Admin</title></svelte:head>
<h1>Ringkasan</h1>
{#if data.coba === 'tawar'}<form method="POST" action="?/coba" class="kotak angkat tumpuk" {@attach enhance()}><h2>Mau uji coba dulu?</h2><p>LinkedIn belum terhubung, jadi belum ada yang bisa membuat ajakan. Mode uji coba mematikan syarat LinkedIn dan nama cocok untuk sementara.</p><div class="baris bungkus"><button class="btn utama" name="nyala" value="1">Nyalakan mode uji coba</button><a class="btn" href="/admin/pengguna">Buat akun penguji</a></div></form>
{:else if data.coba === 'nyala'}<form method="POST" action="?/coba" class="kotak angkat baris bungkus antara" style="background:#fff3d6" {@attach enhance()}><p class="mulur"><b>Mode uji coba menyala.</b> Siapa pun bisa jadi host tanpa LinkedIn. Matikan sebelum dibuka untuk umum.</p><button class="btn" name="nyala" value="0">Matikan</button></form>{/if}
{#if data.awas.length}<div class="daftar">{#each data.awas as a (a.t)}<p class="pesan awas"><span>{a.t}</span><a href={a.h}>Atur</a></p>{/each}</div>{/if}
<div class="ang">{#each kartu as [l, n, k] (l)}<div class="kotak"><span class="kecil redup" style="font-weight:700">{l}</span><b>{n}</b><span class="mini redup">{k}</span></div>{/each}</div>
<div class="kisi rata">
	<section class="kotak tumpuk"><h2>Ajakan per hari, 14 hari terakhir</h2><div class="bar" role="img" aria-label="Jumlah ajakan per hari: {data.tren.map((x) => `${x.d} ${x.n}`).join(', ')}">{#each data.tren as x (x.d)}<div title="{hari(x.d)}: {x.n}"><span>{x.n || ''}</span><i style:height="{(x.n / maks) * 100}%"></i><small>{x.d.slice(8)}</small></div>{/each}</div></section>
	<section class="kotak"><h2>Kesehatan server</h2>
		<div class="atur"><span>Ukuran database</span><span>{GB(r.db)}</span></div><div class="atur"><span>Foto tersimpan<small>{data.driver === 'r2' ? 'Cloudflare R2' : 'Disk server'}</small></span><span>{r.foto_n} · {GB(r.foto_b)}</span></div><div class="atur"><span>Sisa disk</span><span>{GB(data.disk.free)} dari {GB(data.disk.total)}</span></div><div class="atur"><span>Cadangan terakhir<small>{data.cadangan?.r2 ? 'Tersalin ke R2' : 'Hanya di server ini'}</small></span><span>{data.cadangan ? lalu(data.cadangan.at) : 'Belum ada'}</span></div><div class="atur"><span>Antrean kirim<small>Push dan email yang belum terkirim</small></span><span>{r.antre}</span></div><div class="atur"><span>Gagal kirim, 24 jam</span><span>{r.gagal}</span></div></section>
</div>
<style>
	.daftar { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(400px, 100%), 1fr)); gap: 12px; } .daftar p { display: flex; justify-content: space-between; align-items: center; gap: 14px; }
	.ang { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; } @media (min-width: 700px) { .ang { grid-template-columns: repeat(3, minmax(0, 1fr)); } } @media (min-width: 1300px) { .ang { grid-template-columns: repeat(6, minmax(0, 1fr)); } } .ang div { display: flex; flex-direction: column; gap: 2px; } .ang b { font-size: 30px; line-height: 1.2; }
	.rata { align-items: stretch; }
	.bar { flex: 1; min-height: 190px; display: flex; gap: 5px; } .bar div { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; } .bar i { width: 100%; max-width: 26px; min-height: 2px; background: var(--hijau); border-radius: 4px 4px 0 0; } .bar span { font-size: 12px; font-weight: 800; } .bar small { font-size: 11.5px; color: var(--redup); font-weight: 600; margin-top: 4px; }
</style>
