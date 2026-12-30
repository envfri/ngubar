<script lang="ts">
	import { lalu } from '#lib/shared/time.ts';
	import { enhance } from '$app/forms';
	let { data, form } = $props();
	const S: Record<string, [string, string]> = { active: ['Aktif', 'hijau'], restricted: ['Dibatasi', 'kuning'], suspended: ['Ditangguhkan', 'merah'], closed: ['Ditutup', 'merah'] }, L: Record<string, string> = { '': 'belum diisi', tunggu: 'menunggu dicek', disetujui: 'dicek', ditolak: 'ditolak' };
</script>
<svelte:head><title>Pengguna · Admin</title></svelte:head>
<h1>Pengguna</h1>
{#if data.dihapus}<p class="pesan oke" role="status">Pengguna dihapus permanen.</p>{/if}
{#if data.bolehBuat}<details class="kotak" open={!!form}><summary style="cursor:pointer;font-weight:700">Buat akun penguji</summary><form method="POST" action="?/buat" class="tumpuk" style="padding-top:12px" {@attach enhance()}>
	<p class="kecil redup">Untuk uji coba sebelum Google terhubung. Mereka tetap mengisi data diri dan menyetujui aturan saat pertama masuk. Isi email akun penguji yang sudah ada untuk menyetel ulang kata sandinya.</p>
	<div class="baris bungkus"><input class="polos mulur" name="nama" required minlength="3" maxlength="80" placeholder="Nama lengkap" aria-label="Nama lengkap" /><input class="polos mulur" name="email" type="email" required placeholder="Email" aria-label="Email" /><button class="btn utama">Buat akun</button></div>
	{#if form && 'salah' in form}<p class="pesan salah" role="alert">{form.salah}</p>{/if}
	{#if form && 'akun' in form && form.akun}<div class="pesan oke" role="status"><b>{form.akun.baru ? 'Akun dibuat' : 'Kata sandi disetel ulang'}: {form.akun.email}</b><br />Kata sandi sementara: <code style="font-size:17px;user-select:all">{form.akun.sandi}</code><br />Catat sekarang, karena tidak ditampilkan lagi. Wajib diganti saat pertama masuk.</div>{/if}</form></details>{/if}
<div class="baris bungkus">{#each [['semua', 'Semua'], ['masalah', 'Dibatasi atau ditangguhkan']] as [k, l] (k)}<a class="chip" href="?saring={k}" aria-current={data.s === k ? 'page' : undefined}>{l}</a>{/each}</div>
<form class="baris bungkus"><input class="polos" style="max-width:340px" type="search" name="q" value={data.q} placeholder="Nama, email, atau nomor HP" aria-label="Cari pengguna" /><input type="hidden" name="saring" value={data.s} /><button class="btn">Cari</button></form>
{#if data.rows.length}<div class="tbl"><table><thead><tr><th scope="col">Nama</th><th scope="col">Akun</th><th scope="col">Status</th><th scope="col">Laporan</th><th scope="col">Terakhir aktif</th></tr></thead><tbody>{#each data.rows as u (u.id)}<tr><th scope="row"><a href="/admin/pengguna/{u.id}">{u.nama}</a>, {u.umur}{#if u.role !== 'user'}{' '}<span class="tanda gelap">Admin</span>{/if}<br /><span class="mini redup">{u.email}</span></th><td>{u.go ? 'Google' : 'Login lokal'}<br /><span class="mini redup">LinkedIn: {L[u.cek ?? '']}</span></td><td><span class={['tanda', S[u.status][1]]}>{S[u.status][0]}</span>{#if u.hidden}<br /><span class="mini redup">disembunyikan</span>{/if}</td><td>{u.lap}</td><td>{lalu(u.seen)}</td></tr>{/each}</tbody></table></div>{:else}<p class="putus">Tidak ada pengguna yang cocok.</p>{/if}
<div class="baris">{#if data.hal > 1}<a class="btn kecil" href="?q={encodeURIComponent(data.q)}&saring={data.s}&hal={data.hal - 1}">Sebelumnya</a>{/if}{#if data.lanjut}<a class="btn kecil" href="?q={encodeURIComponent(data.q)}&saring={data.s}&hal={data.hal + 1}">Berikutnya</a>{/if}</div>
