<script lang="ts">
	import { enhance } from '$app/forms';
	let { data, form } = $props();
</script>
<svelte:head><title>Verifikasi admin</title></svelte:head>
<main class="halaman" style="max-width:420px;min-height:90dvh;justify-content:center">
	<h1>{data.baru ? 'Amankan akses admin' : 'Verifikasi admin'}</h1>
	{#if data.baru}<p>Pindai kode ini dengan aplikasi autentikator, misalnya Google Authenticator atau Aegis. Setelah itu, setiap masuk ke admin butuh kode 6 angka.</p><div class="kotak qr">{@html data.baru.qr}</div><p class="mini redup">Tidak bisa memindai? Ketik: <b style="font-family:monospace">{data.baru.secret}</b></p>
	{:else}<p>Masukkan kode 6 angka dari aplikasi autentikatormu.</p>{/if}
	<form method="POST" class="tumpuk" {@attach enhance()}><label class="isian">Kode<input name="kode" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]*" maxlength="7" required /></label>{#if form?.message}<p class="salah" role="alert">{form.message}</p>{/if}<button class="btn utama">Masuk ke admin</button></form>
	<a class="teks" href="/">Kembali ke aplikasi</a>
</main>
<style>.qr :global(svg) { display: block; width: 100%; max-width: 230px; margin: 0 auto; }</style>
