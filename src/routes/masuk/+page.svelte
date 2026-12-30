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
			<div class="baris bungkus"><span class="tanda gelap">NGOPI BARENG</span><span class="tanda">Non-profit</span></div>
			<div class="ikonlogo"><Merek s={96} /></div>
			<p class="logo">{data.site}</p>
			<h1>Ngumpul bareng,<br />mulai dari secangkir kopi.</h1>
		</div>
	</section>
	<section class="bawah">
		<div class="dalam tumpuk" style="gap:20px">
			{#if data.pesan}<p class="pesan awas" role="alert">{data.pesan}</p>{/if}
			<ol class="langkah">
				<li><b>1</b>Buka peta, lihat siapa yang lagi buka ajakan ngopi.</li>
				<li><b>2</b>Gabung satu ketuk. Tanpa follow, tanpa swipe.</li>
				<li><b>3</b>Berkabar lewat chat ajakan. Nomor HP tetap rahasia.</li>
			</ol>
			<div class="tumpuk rapat">
				{#if data.google}
					<a class="btn utama besar" href="/auth/google{q}" data-sveltekit-reload><span class="lg bulat">G</span>Lanjut dengan Google</a>
					<p class="mini tengah redup">Siapkan juga username LinkedIn-mu untuk mendaftar.</p>
				{/if}
				{#if data.lokal}<details open={!data.google || !!form?.salah}><summary>Masuk dengan email dan kata sandi</summary>
					<form method="POST" action="?/lokal{q.replace('?', '&')}" class="tumpuk" style="padding-top:12px" {@attach enhance()}>
						<label class="isian">Email<input name="email" type="email" autocomplete="username" required value={form?.email ?? ''} /></label>
						<label class="isian">Kata sandi<input name="sandi" type="password" autocomplete="current-password" required /></label>
						{#if form?.salah}<p class="pesan salah" role="alert">{form.salah}</p>{/if}<button class="btn utama besar">Masuk</button>
						<p class="mini redup">Hanya untuk akun yang dibuatkan admin.</p></form></details>
				{:else if !data.google}<p class="pesan awas">Login belum diatur. Pemilik situs bisa membuat akun dari server: lihat README, bagian Login lokal.</p>{/if}
			</div>
			<a class="teks" style="align-self:center" href="/tentang">Apa itu {data.site}?</a>
			<p class="mini tengah redup">Khusus {data.minAge} tahun ke atas. Sebelum daftar, baca <a href="/legal/aturan-main">Aturan Main</a>, <a href="/legal/tanggung-jawab">Tanggung Jawab</a>, dan <a href="/legal/privasi">Kebijakan Privasi</a>.{#if data.donasi} <a href="/donasi">Donasi</a>{/if}</p>
		</div>
	</section>
</main>
<style>
	summary { cursor: pointer; font-weight: 700; min-height: 44px; display: flex; align-items: center; justify-content: center; }
	.m { min-height: 100dvh; display: flex; flex-direction: column; }
	.atas { background: var(--kuning); border-bottom: var(--b); }
	.dalam { width: 100%; max-width: 440px; margin: 0 auto; padding: 36px 24px 30px; }
	.ikonlogo { margin-top: 18px; }
	.logo { font-size: 58px; line-height: 1; font-weight: 800; letter-spacing: -2.5px; margin: 16px 0 12px; }
	h1 { font-size: 20px; line-height: 1.35; font-weight: 700; letter-spacing: 0; }
	.bawah { flex: 1; } .bawah .dalam { padding-top: 26px; }
	.langkah { display: flex; flex-direction: column; gap: 12px; font-weight: 600; }
	.langkah li { display: flex; gap: 12px; } .langkah b { flex: none; width: 26px; height: 26px; border-radius: 8px; background: var(--putih); border: var(--b); display: grid; place-items: center; font-size: 13px; }
	.besar { min-height: 54px; font-size: 16px; }
	.lg { width: 24px; height: 24px; border-radius: 6px; background: var(--putih); color: var(--tinta); display: grid; place-items: center; font-size: 13px; }
	.bulat { border-radius: 50%; border: var(--b); }
	.tengah { text-align: center; }
	@media (min-width: 900px) {
		.m { flex-direction: row; } .atas { flex: 1.1; border-bottom: 0; border-right: var(--b); display: flex; align-items: center; } .bawah { display: flex; align-items: center; }
		.atas .dalam { max-width: 660px; } .logo { white-space: nowrap; font-size: clamp(84px, 8vw, 146px); letter-spacing: -0.045em; } h1 { font-size: 30px; }
	}
</style>
