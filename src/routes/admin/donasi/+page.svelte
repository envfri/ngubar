<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	let { data, form } = $props();
	let on = $state(untrack(() => data.d.enabled));
</script>
<svelte:head><title>Donasi · Admin</title></svelte:head>
<h1>Donasi</h1>
<p class="pesan awas">Menggalang donasi dari umum di Indonesia butuh izin, dan penyelenggaranya harus berbadan hukum (UU 9/1961, Permensos 8/2021). Biarkan mati sampai keduanya siap.</p>
{#if form?.ok}<p class="pesan oke">{form.ok}</p>{/if}{#if form?.message}<p class="pesan salah" role="alert">{form.message}</p>{/if}
<form method="POST" class="kotak tumpuk" style="max-width:560px" {@attach enhance(() => async ({ update }) => update({ reset: false }))}><label class="centang"><input type="checkbox" name="enabled" bind:checked={on} />Tampilkan halaman donasi</label><label class="isian">Tautan donasi<input name="url" type="url" value={data.d.url} placeholder="https://" /></label>{#if on}<label class="centang"><input type="checkbox" name="izin" />Badan hukum dan izin pengumpulan uang sudah ada</label>{/if}<button class="btn utama">Simpan</button></form>
