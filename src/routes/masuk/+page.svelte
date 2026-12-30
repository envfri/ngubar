<script lang="ts">
	import { page } from '$app/state';
	import Merek from '#lib/ui/Merek.svelte';
	import { enhance } from '$app/forms';
	let { data, form } = $props();
	const q = $derived(data.next === '/' ? '' : `?next=${encodeURIComponent(data.next)}`);
</script>
<svelte:head>
	<title>{data.site} · Ngopi bareng, mulai dari secangkir kopi</title>
	<meta name="description" content="Lihat siapa yang lagi buka ajakan ngopi di sekitarmu, gabung satu ketuk, ketemu di kafe. Gratis dan non-profit." />
	<meta property="og:title" content="{data.site} · Ngumpul bareng, mulai dari kopi" /><meta property="og:description" content="Lihat siapa yang lagi buka ajakan ngopi di sekitarmu, gabung satu ketuk, ketemu di kafe." /><meta property="og:image" content="{page.url.origin}/og.png" /><meta property="og:image:width" content="1200" /><meta property="og:image:height" content="630" /><meta name="twitter:card" content="summary_large_image" />
</svelte:head>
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
				{#if data.linkedin}
					<a class="btn gelap besar" href="/auth/linkedin{q}" data-sveltekit-reload><span class="lg">in</span>Lanjut dengan LinkedIn</a>
					<p class="mini tengah" style="color:var(--hijau);font-weight:700;margin-bottom:8px">Disarankan. Profilmu langsung bertanda LinkedIn tertaut.</p>
				{/if}
				{#if data.google}
					<a class="btn besar" href="/auth/google{q}" data-sveltekit-reload><span class="lg bulat">G</span>Lanjut dengan Google</a>
					<p class="mini tengah redup">Bisa lihat peta dan ikut ajakan ramai-ramai. Untuk jadi host, hubungkan LinkedIn setelah masuk.</p>
				{/if}
				{#if data.lokal}<details open={(!data.linkedin && !data.google) || !!form?.salah}><summary>Masuk dengan email dan kata sandi</summary>
					<form method="POST" action="?/lokal{q.replace('?', '&')}" class="tumpuk" style="padding-top:12px" {@attach enhance()}>
						<label class="isian">Email<input name="email" type="email" autocomplete="username" required value={form?.email ?? ''} /></label>
						<label class="isian">Kata sandi<input name="sandi" type="password" autocomplete="current-password" required /></label>
						{#if form?.salah}<p class="pesan salah" role="alert">{form.salah}</p>{/if}<button class="btn utama besar">Masuk</button>
						<p class="mini redup">Hanya untuk akun yang dibuatkan admin.</p></form></details>
				{:else if !data.linkedin && !data.google}<p class="pesan awas">Login belum diatur. Pemilik situs bisa membuat akun dari server: lihat README, bagian Login lokal.</p>{/if}
			</div>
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
		.atas .dalam { max-width: 620px; } .logo { font-size: clamp(90px, 10vw, 150px); letter-spacing: -0.045em; } h1 { font-size: 30px; }
	}
</style>
