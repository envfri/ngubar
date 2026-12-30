<script lang="ts">
	import { enhance } from '$app/forms';
	import Icon from '#lib/ui/Icon.svelte';
	import Turnstile from '#lib/ui/Turnstile.svelte';
	let { data, form } = $props();
	let sibuk = $state(false);
	const e = $derived((form?.errors ?? {}) as Record<string, string>);
	const v = $derived(form?.v);
	const punya = (p: string) => data.akun.some((a) => a.p === p);
	const LABEL: Record<string, string> = { google: 'Google', linkedin: 'LinkedIn' };
</script>
<svelte:head><title>Lengkapi data · {data.site}</title></svelte:head>
<main class="halaman">
	<form method="POST" action="/keluar"><button class="teks">Keluar</button></form>
	<div class="tumpuk rapat"><h1>Lengkapi data dirimu</h1><p class="redup">Sekali saja. Yang tampil ke orang lain hanya nama depan, inisial, dan usia.</p></div>
	{#if data.galat}<p class="pesan awas" role="alert">Akun itu belum bisa dihubungkan. Mungkin sudah dipakai, atau prosesnya dibatalkan.</p>{/if}
	{#if form?.message}<p class="pesan salah" role="alert">{form.message}</p>{/if}

	<section class="kotak tumpuk" style="gap:10px">
		<h2>Akun terhubung</h2>
		{#each ['linkedin', 'google'] as p (p)}
			{const a = $derived(data.akun.find((x) => x.p === p))}
			<div class="baris antara">
				<span class="mulur"><b>{LABEL[p]}</b><br /><span class="mini redup">{a ? a.nama : 'Belum terhubung'}</span></span>
				{#if a}<span class="tanda hijau"><Icon n="centang" s={13} />Terhubung</span>
				{:else if p === 'google' ? data.google : data.linkedin}<a class="btn kecil" href="/auth/{p}?next={encodeURIComponent(data.next)}" data-sveltekit-reload>Hubungkan</a>{/if}
			</div>
		{/each}
		{#if data.perluCocok && !(punya('google') && punya('linkedin'))}<p class="mini redup">Hubungkan keduanya dengan nama yang sama kalau kamu mau membuat ajakan atau ngopi berdua. Bisa juga nanti dari halaman Akun.</p>{/if}
	</section>

	<form method="POST" class="tumpuk" {@attach enhance(() => { sibuk = true; return async ({ update }) => { await update({ reset: false }); sibuk = false; }; })}>
		<label class="isian">Nama lengkap<input name="nama" value={v?.nama ?? data.nama} autocomplete="name" required maxlength="80" aria-invalid={!!e.nama} />{#if e.nama}<span class="salah">{e.nama}</span>{/if}</label>
		{#if data.email}
			<label class="isian">Email<input type="email" value={data.email} readonly /><span class="bantu">Dari akunmu. Tidak ditampilkan ke siapa pun.</span></label>
		{:else}
			<label class="isian">Email<input type="email" name="email" value={v?.email ?? ''} autocomplete="email" required aria-invalid={!!e.email} />{#if e.email}<span class="salah">{e.email}</span>{/if}</label>
		{/if}
		<label class="isian">Tanggal lahir<input type="date" name="lahir" value={v?.lahir ?? ''} max={data.maks} min="1920-01-01" autocomplete="bday" required aria-invalid={!!e.lahir} />{#if e.lahir}<span class="salah">{e.lahir}</span>{/if}<span class="bantu">Minimal {data.minAge} tahun. Yang tampil hanya umurmu.</span></label>
		<label class="isian">Nomor HP<input type="tel" name="nomor" value={v?.nomor ?? ''} placeholder="0812 3456 7890" autocomplete="tel" inputmode="tel" required aria-invalid={!!e.nomor} />{#if e.nomor}<span class="salah">{e.nomor}</span>{/if}<span class="bantu">Wajib, dan tidak pernah ditampilkan ke pengguna lain.</span></label>
		<fieldset class="isian"><legend>Kamu</legend>
			<div class="g3">
				{#each [['cewek', 'Cewek'], ['cowok', 'Cowok'], ['rahasia', 'Tidak disebut']] as [k, l] (k)}<label class="pil"><input type="radio" name="gender" value={k} checked={v?.gender === k} required />{l}</label>{/each}
			</div>
			{#if e.gender}<span class="salah">{e.gender}</span>{/if}
			<span class="bantu">Dipakai untuk ajakan khusus cewek atau cowok, dan terlihat oleh calon peserta kalau kamu menjadi host. Kalau tidak disebut, kamu bisa ikut ajakan Bebas. Setelah disimpan, hanya admin yang bisa mengubahnya.</span>
		</fieldset>
		{#if data.akun.some((a) => a.foto)}<label class="centang"><input type="checkbox" name="foto" checked />Pakai foto dari akunku sebagai foto profil</label>{/if}
		<label class="centang"><input type="checkbox" name="setuju" required /><span>Aku berusia {data.minAge} tahun ke atas, setuju dengan <a href="/legal/aturan-main" target="_blank">Aturan Main</a> dan <a href="/legal/privasi" target="_blank">Kebijakan Privasi</a>, dan paham bahwa setiap pertemuan adalah <a href="/legal/tanggung-jawab" target="_blank">tanggung jawabku sendiri</a>.</span></label>
		{#if e.setuju}<span class="salah">{e.setuju}</span>{/if}
		<Turnstile sitekey={data.sitekey} />
		{#if e.robot}<span class="salah">{e.robot}</span>{/if}
		<button class="btn utama" disabled={sibuk}>{sibuk ? 'Menyimpan…' : 'Mulai ngubar'}</button>
	</form>
</main>
<style>
	fieldset { border: 0; padding: 0; margin: 0; } legend { padding: 0; margin-bottom: 6px; }
	.g3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
	.pil { display: flex; align-items: center; justify-content: center; min-height: 48px; padding: 4px 6px; text-align: center; line-height: 1.2; background: var(--putih); border: var(--b); border-radius: var(--r); font-size: 14px; font-weight: 800; cursor: pointer; }
	.pil input { position: absolute; opacity: 0; } .pil:has(:checked) { background: var(--tinta); color: var(--kuning); } .pil:has(:focus-visible) { outline: 3px solid #2563eb; outline-offset: 2px; }
</style>
