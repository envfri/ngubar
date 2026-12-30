<script lang="ts">
	import { enhance } from '$app/forms';
	import { lalu } from '#lib/shared/time.ts';
	let { data, form } = $props();
	const P: Record<string, string> = { owner: 'Pemilik', moderator: 'Moderator', content: 'Pengelola konten' };
</script>
<svelte:head><title>Peran · Admin</title></svelte:head>
<h1>Peran admin</h1>
{#if form?.ok}<p class="pesan oke">{form.ok}</p>{/if}{#if form?.message}<p class="pesan salah" role="alert">{form.message}</p>{/if}
<div class="tbl"><table><thead><tr><th scope="col">Nama</th><th scope="col">Peran</th><th scope="col">Dua langkah</th><th scope="col">Terakhir aktif</th><th scope="col"><span class="sr">Tindakan</span></th></tr></thead><tbody>{#each data.a as u (u.id)}<tr><th scope="row">{u.nama}{u.id === data.aku ? ' (kamu)' : ''}<br /><span class="mini redup">{u.email}</span></th><td>{P[u.role]}</td><td>{u.dua ? 'Aktif' : 'Belum diatur'}</td><td>{lalu(u.seen)}</td><td>{#if u.id !== data.aku}<div class="baris bungkus"><form method="POST" action="?/atur" {@attach enhance()}><input type="hidden" name="email" value={u.email} /><button class="btn kecil bahaya" name="role" value="user">Cabut peran</button></form>{#if u.dua}<form method="POST" action="?/reset2fa" {@attach enhance()}><button class="btn kecil" name="id" value={u.id}>Reset dua langkah</button></form>{/if}</div>{/if}</td></tr>{/each}</tbody></table></div>
<form method="POST" action="?/atur" class="kotak tumpuk" style="max-width:560px" {@attach enhance()}><h2>Beri peran</h2><label class="isian">Email akun<input type="email" name="email" required /></label><label class="isian">Peran<select name="role"><option value="moderator">Moderator: laporan, pengguna, ajakan, tempat</option><option value="content">Pengelola konten: tempat, kategori, template, legal, donasi</option><option value="owner">Pemilik: semuanya</option></select></label><button class="btn utama">Simpan peran</button></form>
