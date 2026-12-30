<script lang="ts">
	import { enhance } from '$app/forms';
	let { data, form } = $props();
</script>
<svelte:head><title>{data.p.name} · Admin</title></svelte:head>
<a href="/admin/tempat?saring=semua" class="kecil tebal">← Semua tempat</a>
<h1>{data.p.name}</h1>
{#if form?.ok}<p class="pesan oke" role="status">{form.ok}</p>{/if}{#if form?.message}<p class="pesan salah" role="alert">{form.message}</p>{/if}
<div class="kisi">
	<section class="kotak tumpuk"><h2>Foto ({data.foto.filter((f) => f.status === 'approved').length} dari {data.maks})</h2>
		<div class="fs">{#each data.foto as f (f.id)}<div class="tumpuk" style="gap:6px"><a href={f.url} target="_blank"><img src={f.url} alt="Foto {data.p.name}" loading="lazy" /></a>{#if f.status === 'pending'}<span class="tanda kuning">Menunggu</span>{/if}<form method="POST" action="?/foto" class="baris" style="gap:6px" {@attach enhance()}><input type="hidden" name="id" value={f.id} />{#if f.status === 'pending'}<button class="btn kecil hijau" name="ok" value="1">Setujui</button>{/if}<button class="btn kecil bahaya" name="ok" value="0">Hapus</button></form></div>{:else}<p class="redup">Belum ada foto.</p>{/each}</div>
		<form method="POST" action="?/unggah" enctype="multipart/form-data" class="tumpuk" {@attach enhance()}><label class="isian">Unggah foto<input type="file" name="foto" accept="image/*" required /><span class="bantu">Pakai foto sendiri atau yang diizinkan kafenya. Foto dari Google Maps tidak boleh disalin.</span></label><button class="btn utama">Unggah</button></form></section>
	<form class="kotak tumpuk" method="POST" action="?/data" {@attach enhance(() => async ({ update }) => update({ reset: false }))}><h2>Data tempat</h2><label class="isian">Nama<input name="name" value={data.p.name} required maxlength="70" /></label><label class="isian">Alamat<input name="address" value={data.p.address} maxlength="160" /></label><label class="isian">Kecamatan<input name="area" value={data.p.area} required /></label><label class="isian">Kota<input name="city" value={data.p.city} required /></label><button class="btn">Simpan data</button></form>
</div>
<style>.fs { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px; } img { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; border: var(--b); border-radius: 12px; display: block; }</style>
