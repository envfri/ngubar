<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import { bacaLinkedin, urlLinkedin } from '#lib/shared/linkedin.ts';
	import { MAKS_BIO, MIN_BIO } from '#lib/shared/rules.ts';
	import Turnstile from '#lib/ui/Turnstile.svelte';
	let { data, form } = $props();
	let sibuk = $state(false), linkedin = $state(untrack(() => form?.v?.linkedin ?? '')), bio = $state(untrack(() => form?.v?.bio ?? ''));
	const li = $derived(bacaLinkedin(linkedin));
	const e = $derived((form?.errors ?? {}) as Record<string, string>);
	const v = $derived(form?.v);
</script>
<svelte:head><title>Lengkapi data · {data.site}</title></svelte:head>
<main class="halaman wadah">
	<form method="POST" action="/keluar"><button class="teks">Keluar</button></form>
	<div class="tumpuk rapat"><h1>Lengkapi data dirimu</h1><p class="redup">Sekali saja. Yang tampil ke orang lain hanya nama depan, inisial, usia, dan perkenalanmu.</p></div>
	{#if data.galat}<p class="pesan awas" role="alert">Akun itu belum bisa dihubungkan. Mungkin sudah dipakai, atau prosesnya dibatalkan.</p>{/if}
	{#if form?.message}<p class="pesan salah" role="alert">{form.message}</p>{/if}

	{#if data.google && !data.akun.length}<a class="btn" href="/auth/google?next={encodeURIComponent(data.next)}" data-sveltekit-reload>Hubungkan Google</a>{/if}

	<form method="POST" class="tumpuk isi" {@attach enhance(() => { sibuk = true; return async ({ update }) => { await update({ reset: false }); sibuk = false; }; })}>
		<label class="isian">Nama lengkap<input name="nama" value={v?.nama ?? data.nama} autocomplete="name" required maxlength="80" aria-invalid={!!e.nama} />{#if e.nama}<span class="salah">{e.nama}</span>{/if}<span class="bantu">Samakan dengan nama di LinkedIn.</span></label>
		{#if data.email}
			<label class="isian">Email<input type="email" value={data.email} readonly /><span class="bantu">Dari akunmu. Tidak ditampilkan ke siapa pun.</span></label>
		{:else}
			<label class="isian">Email<input type="email" name="email" value={v?.email ?? ''} autocomplete="email" required aria-invalid={!!e.email} />{#if e.email}<span class="salah">{e.email}</span>{/if}</label>
		{/if}
		<label class="isian">Username LinkedIn{data.wajibLinkedin ? '' : ' (opsional)'}<input name="linkedin" bind:value={linkedin} placeholder="Cek username LinkedIn-mu" autocapitalize="none" autocomplete="off" spellcheck="false" required={data.wajibLinkedin} maxlength="200" aria-invalid={!!e.linkedin} />{#if e.linkedin}<span class="salah">{e.linkedin}</span>{/if}<span class="bantu">{#if li}Periksa: <a href={urlLinkedin(li)} target="_blank" rel="noopener noreferrer">linkedin.com/in/{li}</a>.{:else}Bagian akhir alamat profilmu: linkedin.com/in/<b>username</b>. Boleh tempel tautannya.{/if} Kami cek belakangan, kamu bisa langsung mulai.</span></label>
		<label class="isian">Tanggal lahir<input type="date" name="lahir" value={v?.lahir ?? ''} max={data.maks} min="1920-01-01" autocomplete="bday" required aria-invalid={!!e.lahir} />{#if e.lahir}<span class="salah">{e.lahir}</span>{/if}<span class="bantu">Minimal {data.minAge} tahun. Yang tampil hanya umurmu.</span></label>
		<label class="isian">Nomor HP<input type="tel" name="nomor" value={v?.nomor ?? ''} placeholder="0812 3456 7890" autocomplete="tel" inputmode="tel" required aria-invalid={!!e.nomor} />{#if e.nomor}<span class="salah">{e.nomor}</span>{/if}<span class="bantu">Wajib, dan tidak pernah ditampilkan ke pengguna lain.</span></label>
		<fieldset class="isian"><legend>Kamu</legend>
			<div class="g3">
				{#each [['cewek', 'Cewek'], ['cowok', 'Cowok']] as [k, l] (k)}<label class="pil"><input type="radio" name="gender" value={k} checked={v?.gender === k} required />{l}</label>{/each}
			</div>
			{#if e.gender}<span class="salah">{e.gender}</span>{/if}
			<span class="bantu">Dipakai untuk ajakan khusus cewek atau cowok, dan terlihat oleh calon peserta kalau kamu menjadi host. Setelah disimpan, hanya admin yang bisa mengubahnya.</span>
		</fieldset>
		<label class="isian penuh">Siapa kamu?<textarea name="bio" rows="2" required minlength={MIN_BIO} maxlength={MAKS_BIO} placeholder="Desainer produk. Suka kopi susu dan film." aria-invalid={!!e.bio} bind:value={bio}></textarea>{#if e.bio}<span class="salah">{e.bio}</span>{/if}<span class="bantu">Ceritakan singkat, misalnya pekerjaan dan hal yang kamu suka. Tampil di profil dan di ajakanmu. {MAKS_BIO - bio.length} karakter lagi.</span></label>
		{#if data.akun.some((a) => a.foto)}<label class="centang"><input type="checkbox" name="foto" checked />Pakai foto dari akunku sebagai foto profil</label>{/if}
		<label class="centang"><input type="checkbox" name="setuju" required /><span>Aku berusia {data.minAge} tahun ke atas, setuju dengan <a href="/legal/aturan-main" target="_blank">Aturan Main</a> dan <a href="/legal/privasi" target="_blank">Kebijakan Privasi</a>, dan paham bahwa setiap pertemuan adalah <a href="/legal/tanggung-jawab" target="_blank">tanggung jawabku sendiri</a>.</span></label>
		{#if e.setuju}<span class="salah">{e.setuju}</span>{/if}
		<Turnstile sitekey={data.sitekey} />
		{#if e.robot}<span class="salah">{e.robot}</span>{/if}
		<button class="btn utama" disabled={sibuk}>{sibuk ? 'Menyimpan…' : 'Mulai ngubar'}</button>
	</form>
</main>
<style>
	@media (min-width: 720px) { .wadah { max-width: 920px; } .isi { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(8px, 1.8dvh, 20px) 28px; align-items: start; padding: clamp(14px, 2.4dvh, 26px); background: var(--putih); border: var(--b); border-radius: 22px; } .isi > :global(:not(.isian)), .penuh { grid-column: 1 / -1; } }
	fieldset { border: 0; padding: 0; margin: 0; } legend { padding: 0; margin-bottom: 6px; }
	.g3 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
	.pil { display: flex; align-items: center; justify-content: center; min-height: 48px; padding: 4px 6px; text-align: center; line-height: 1.2; background: var(--putih); border: var(--b); border-radius: var(--r); font-size: 14px; font-weight: 800; cursor: pointer; }
	.pil input { position: absolute; opacity: 0; } .pil:has(:checked) { background: var(--tinta); color: var(--kuning); } .pil:has(:focus-visible) { outline: 3px solid #2563eb; outline-offset: 2px; }
</style>
