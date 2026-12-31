<script lang="ts">
	import Seo from '#lib/ui/Seo.svelte';
	import Merek from '#lib/ui/Merek.svelte';
	import { enhance } from '$app/forms';
	let { data, form } = $props();
	const q = $derived(data.next === '/' ? '' : `?next=${encodeURIComponent(data.next)}`);
	const ld = $derived([
		{ '@type': 'Organization', '@id': `${data.seo.asal}/#organisasi`, name: data.site, url: data.seo.asal, logo: `${data.seo.asal}/ikon-512.png` },
		{ '@type': 'WebSite', '@id': `${data.seo.asal}/#situs`, name: data.site, alternateName: 'Ngumpul Bareng', url: data.seo.asal, inLanguage: 'id', publisher: { '@id': `${data.seo.asal}/#organisasi` } },
		{ '@type': 'WebApplication', name: data.site, url: data.seo.asal, applicationCategory: 'SocialNetworkingApplication', operatingSystem: 'Web', description: data.seo.uraian, inLanguage: 'id', offers: { '@type': 'Offer', price: 0, priceCurrency: 'IDR' } }
	]);
</script>
<Seo judul="{data.site} · {data.seo.judul}" uraian={data.seo.uraian} alt="{data.site}: ngumpul bareng, mulai dari secangkir kopi" data={ld} />
<main class="m">
	<section class="atas">
		<div class="dalam">
			<div class="ikonlogo"><Merek s={96} /></div>
			<p class="logo">{data.site}</p>
			<h1>Ngumpul bareng,<br />mulai dari secangkir kopi.</h1>
		</div>
	</section>
	<section class="bawah">
		<div class="dalam tumpuk isian-masuk">
			{#if data.pesan}<p class="pesan awas" role="alert">{data.pesan}</p>{/if}
			<ol class="langkah">
				<li><b>1</b>Lihat ajakan ngopi di peta</li>
				<li><b>2</b>Gabung tanpa follow, tanpa swipe</li>
				<li><b>3</b>Berkabar di chat, nomor HP rahasia</li>
			</ol>
			<div class="tumpuk rapat">
				{#if data.google}
					<a class="btn utama besar" href="/auth/google{q}" data-sveltekit-reload><span class="lg bulat">G</span>Lanjut dengan Google</a>
					<p class="mini tengah redup siapkan">Siapkan juga username LinkedIn-mu untuk mendaftar.</p>
				{/if}
				{#if data.lokal}<details open={!data.google || !!form?.salah}><summary>Masuk dengan email dan kata sandi</summary>
					<form method="POST" action="?/lokal{q.replace('?', '&')}" class="tumpuk" style="padding-top:12px" {@attach enhance()}>
						<label class="isian">Email<input name="email" type="email" autocomplete="username" required value={form?.email ?? ''} /></label>
						<label class="isian">Kata sandi<input name="sandi" type="password" autocomplete="current-password" required /></label>
						{#if form?.salah}<p class="pesan salah" role="alert">{form.salah}</p>{/if}<button class="btn utama besar">Masuk</button></form></details>
				{:else if !data.google}<p class="pesan awas">Login belum diatur. Pemilik situs bisa membuat akun dari server: lihat README, bagian Login lokal.</p>{/if}
			</div>
			<a class="teks tentang" style="align-self:center" href="/tentang">Apa itu {data.site}?</a>
			<p class="mini tengah redup">Khusus {data.minAge} tahun ke atas. Sebelum daftar, baca <a href="/legal/aturan-main">Aturan Main</a>, <a href="/legal/tanggung-jawab">Tanggung Jawab</a>, dan <a href="/legal/privasi">Kebijakan Privasi</a>.{#if data.donasi} <a href="/donasi">Donasi</a>{/if}</p>
		</div>
	</section>
</main>
<style>
	summary { cursor: pointer; font-weight: 700; min-height: 44px; display: flex; align-items: center; justify-content: center; }
	/* Selalu pas satu layar: bidang kuning mengisi sisa tinggi, dan isinya mengecil di layar pendek. */
	.m { min-height: 100dvh; display: flex; flex-direction: column; }
	.atas { flex: 1; display: flex; align-items: center; background: var(--kuning); border-bottom: var(--b); padding-top: env(safe-area-inset-top); }
	.dalam { width: 100%; max-width: 440px; margin: 0 auto; padding: clamp(14px, 3.4dvh, 36px) 24px; }
	.ikonlogo { line-height: 0; } .ikonlogo :global(svg) { width: clamp(52px, 12dvh, 120px); height: auto; }
	.logo { font-size: clamp(38px, 8.4dvh, 76px); line-height: 1; font-weight: 800; letter-spacing: -0.045em; margin: clamp(6px, 1.6dvh, 16px) 0 clamp(4px, 1.2dvh, 12px); }
	h1 { font-size: clamp(16.5px, 2.7dvh, 22px); line-height: 1.32; font-weight: 700; letter-spacing: 0; }
	.isian-masuk { gap: clamp(8px, 2dvh, 20px); padding-bottom: calc(clamp(12px, 2.4dvh, 28px) + env(safe-area-inset-bottom)); }
	.langkah { display: flex; flex-direction: column; gap: clamp(6px, 1.3dvh, 12px); font-weight: 600; }
	.langkah li { display: flex; align-items: center; gap: 12px; } .langkah b { flex: none; width: 26px; height: 26px; border-radius: 8px; background: var(--putih); border: var(--b); display: grid; place-items: center; font-size: 13px; }
	.besar { min-height: clamp(48px, 7dvh, 56px); font-size: 16px; }
	.lg { width: 24px; height: 24px; border-radius: 6px; background: var(--putih); color: var(--tinta); display: grid; place-items: center; font-size: 13px; }
	.bulat { border-radius: 50%; border: var(--b); }
	.tengah { text-align: center; }
	/* HP sangat pendek. */
	@media (max-width: 899px) and (max-height: 590px) { .ikonlogo :global(svg) { width: 40px; } .logo { font-size: 32px; } .tentang { padding: 2px 0; } }
	/* Formulir kata sandi terbuka di layar pendek: sisakan yang dipakai saja. */
	@media (max-width: 899px) and (max-height: 760px) { .m:has(details[open]) .ikonlogo { display: none; } }
	@media (max-height: 760px) {
		.isian-masuk:has(details[open]) :is(.langkah, .tentang, .siapkan) { display: none; }
		details[open] form { gap: 8px; padding-top: 0 !important; } details[open] .isian { gap: 3px; } details[open] .isian input { min-height: 44px; padding-block: 6px; } details[open] .pesan { padding: 7px 12px; font-size: 13px; }
	}
	@media (min-width: 900px) {
		.m { flex-direction: row; } .atas { flex: 1.1; border-bottom: 0; border-right: var(--b); } .bawah { flex: 1; display: flex; align-items: center; }
		.atas .dalam { max-width: 720px; } .bawah .dalam { max-width: 480px; } .ikonlogo :global(svg) { width: clamp(88px, 17dvh, 170px); } .logo { white-space: nowrap; font-size: clamp(76px, min(9vw, 19dvh), 176px); } h1 { font-size: clamp(24px, 4dvh, 38px); } .langkah { font-size: 17px; }
	}
</style>
