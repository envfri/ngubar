<script lang="ts">
	import { enhance } from '$app/forms';
	let { data, form } = $props();
</script>
<svelte:head><title>Notifikasi · Admin</title></svelte:head>
<div><h1>Notifikasi & template</h1><p class="redup">Kata dalam kurung kurawal diganti otomatis. Kanal dan waktu pengingat diatur di Konfigurasi.</p></div>
<div class="baris bungkus"><span class={['tanda', data.kanal.push ? 'hijau' : 'merah']}>Push {data.kanal.push ? 'menyala' : 'mati'}</span><span class={['tanda', data.kanal.email ? 'hijau' : 'merah']}>Email {data.kanal.email ? 'menyala' : 'mati'}</span><span class="tanda">WhatsApp menyusul</span></div>
{#if form?.ok}<p class="pesan oke">{form.ok}</p>{/if}{#if form?.message}<p class="pesan salah" role="alert">{form.message}</p>{/if}
<div class="kisi">{#each data.tpl as x (x.type)}<form method="POST" class="kotak tumpuk" style="gap:10px" {@attach enhance(() => async ({ update }) => update({ reset: false }))}><input type="hidden" name="type" value={x.type} /><div class="baris antara"><h2>{x.label}</h2><span class="tanda">{x.email ? 'Push + email' : 'Push saja'}</span></div><label class="isian">Judul<input name="title" value={x.title} maxlength="100" required /></label><label class="isian">Isi<textarea name="body" rows="2" maxlength="300" required>{x.body}</textarea></label>{#if x.vars.length}<p class="mini redup">Bisa dipakai: {x.vars.join(' ')}</p>{/if}<div class="baris"><button class="btn kecil utama">Simpan</button>{#if x.ubah}<button class="btn kecil" name="bawaan" value="1">Kembalikan bawaan</button>{/if}</div></form>{/each}</div>
