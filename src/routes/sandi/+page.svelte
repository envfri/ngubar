<script lang="ts">
	import { enhance } from '$app/forms';
	let { data, form } = $props();
</script>
<svelte:head><title>Ganti kata sandi</title></svelte:head>
<main class="halaman">
	<h1>{data.wajib ? 'Buat kata sandi barumu' : 'Ganti kata sandi'}</h1>
	{#if data.wajib}<p>Kata sandi sementara hanya untuk masuk pertama kali.</p>{/if}
	<form method="POST" class="kotak tumpuk" {@attach enhance()}>
		<input type="hidden" name="email" autocomplete="username" value={data.email} />
		{#if !data.wajib}<label class="isian">Kata sandi lama<input name="lama" type="password" autocomplete="current-password" required /></label>{/if}
		<label class="isian">Kata sandi baru<input name="baru" type="password" autocomplete="new-password" required minlength={data.min} /><span class="bantu">Minimal {data.min} huruf. Beberapa kata acak lebih kuat dan mudah diingat.</span></label>
		<label class="isian">Ulangi kata sandi baru<input name="ulang" type="password" autocomplete="new-password" required /></label>
		{#if form?.salah}<p class="pesan salah" role="alert">{form.salah}</p>{/if}
		<button class="btn utama">Simpan kata sandi</button>
	</form>
	{#if data.wajib}<form method="POST" action="/keluar"><button class="teks">Keluar</button></form>{:else}<a class="teks" href="/akun">Batal</a>{/if}
</main>
