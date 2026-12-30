<script lang="ts">
	import { enhance } from '$app/forms';
	import { hariLengkap } from '#lib/shared/time.ts';
	let { data, form } = $props();
</script>
<svelte:head><title>Konten · Admin</title></svelte:head>
<h1>Konten & legal</h1>
<p class="pesan awas">Naskah awal ini titik mulai, bukan nasihat hukum. Minta ahli hukum meninjaunya sebelum dibuka untuk umum.</p>
{#if form?.ok}<p class="pesan oke">{form.ok}</p>{/if}{#if form?.message}<p class="pesan salah" role="alert">{form.message}</p>{/if}
<div class="baris bungkus">{#each data.daftar as d (d.slug)}<a class="chip" href="?dok={d.slug}" aria-current={d.slug === data.d.slug ? 'page' : undefined}>{d.title} · v{d.version}</a>{/each}</div>
{#key data.d.slug + data.d.version}<form method="POST" action="?dok={data.d.slug}" class="kotak tumpuk" {@attach enhance(() => async ({ update }) => update({ reset: false }))}><input type="hidden" name="slug" value={data.d.slug} /><label class="isian">Judul<input name="title" value={data.d.title} required maxlength="80" /></label><label class="isian">Isi<textarea name="body" rows="22" required style="font-weight:500;font-size:14.5px">{data.d.body}</textarea><span class="bantu">Judul bagian: ## Judul. Daftar: - butir. Tebal: **teks**. Diisi otomatis: {'{{situs}} {{usia}} {{pengendali}} {{kontak}} {{hari_foto}}'}</span></label>{#if data.d.wajib}<label class="centang"><input type="checkbox" name="ulang" />Perubahan penting: minta semua pengguna menyetujui ulang</label>{/if}<div class="baris"><button class="btn utama">Simpan versi baru</button><a class="btn" href="/legal/{data.d.slug}" target="_blank">Lihat</a></div><p class="mini redup">Versi {data.d.version}, sejak {hariLengkap(data.d.at)}.</p></form>{/key}
