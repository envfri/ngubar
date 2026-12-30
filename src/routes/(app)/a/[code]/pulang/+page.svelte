<script lang="ts">
	import { enhance } from '$app/forms';
	import Avatar from '#lib/ui/Avatar.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import Lapor from '#lib/ui/Lapor.svelte';
	let { data, form } = $props();
	let lapor = $state<{ id: string; nama: string } | null>(null), buka = $state(false);
</script>
<svelte:head><title>Sudah pulang aman?</title></svelte:head>
<main class="halaman wadah">
	{#if data.safe === 'help'}
		<h1>Kami sudah memberi tahu admin</h1>
		<p>Kalau kamu dalam bahaya sekarang, jangan menunggu kami. Hubungi:</p>
		<div class="darurat"><a href="tel:112"><b>112</b>Layanan darurat</a><a href="tel:110"><b>110</b>Polisi</a><a href="tel:129"><b>129</b>SAPA, untuk perempuan dan anak</a></div>
		<p class="kecil">SAPA 129 juga bisa lewat <a href="https://wa.me/628111129129" target="_blank" rel="noopener">WhatsApp 08111-129-129</a>.</p>
		<form method="POST" action="?/cerita" class="kotak tumpuk" {@attach enhance(() => async ({ update }) => update({ reset: false }))}><h2>Apa yang terjadi?</h2><label class="isian">Ceritakan seperlunya (opsional)<textarea name="cerita" rows="3" maxlength="1000"></textarea><span class="bantu">Hanya dibaca admin. Admin bisa menghubungi nomor HP di akunmu.</span></label>{#if form && 'terkirim' in form}<p class="pesan oke" role="status">Ceritamu sudah kami terima.</p>{/if}<button class="btn utama">Kirim ke admin</button></form>
		{#if data.lain.length}<section class="kotak tumpuk"><h2>Laporkan seseorang</h2>{#each data.lain as o (o.id)}<div class="baris"><Avatar u={o} /><b class="mulur">{o.nama}, {o.umur}</b><button class="btn kecil bahaya" onclick={() => { lapor = o; buka = true; }}>Laporkan</button></div>{/each}</section>{/if}
		<form method="POST" action="?/jawab" {@attach enhance()}><button class="btn penuh" name="aman" value="1">Sekarang aku sudah aman</button></form>
	{:else if data.safe === 'ok'}
		<div class="kotak angkat tumpuk" style="background:var(--hijau-muda)"><Icon n="perisai" s={40} /><h1>Syukurlah, terima kasih sudah mengabari.</h1></div>
		{#if data.bingkai}<a class="btn utama" href="/a/{data.code}/bingkai"><Icon n="kamera" />Bagikan foto berbingkai</a>{/if}<a class={['btn', { utama: !data.bingkai }]} href="/a/{data.code}">Catat siapa yang datang</a><a class="btn" href="/buat?dari={data.code}"><Icon n="ulang" />Ngopi lagi di sini</a>
		<form method="POST" action="?/jawab" {@attach enhance()}><button class="teks" name="aman" value="0">Ternyata ada yang tidak beres</button></form>
	{:else if !data.mulai}<h1>Ajakannya belum mulai</h1><a class="btn utama" href="/a/{data.code}">Lihat ajakan</a>
	{:else}
		<h1>Sudah pulang aman?</h1><p>Dari ngopi di {data.kafe}. Peserta lain tidak melihat jawabanmu.</p>
		<form method="POST" action="?/jawab" class="tumpuk pilih" {@attach enhance()}><button class="btn hijau besar" name="aman" value="1"><Icon n="centang" s={24} w={3} />Aman</button><button class="btn bahaya besar" name="aman" value="0"><Icon n="awas" s={24} />Ada yang tidak beres</button></form>
		<p class="mini redup">Kalau kamu tidak jadi datang, pilih Aman. {data.kontak ? `Kontak kami: ${data.kontak}.` : ''} NGUBAR bukan layanan darurat. Dalam bahaya, hubungi <a href="tel:112">112</a>.</p>
	{/if}
</main>
{#if lapor}<Lapor bind:buka orang={lapor} kode={data.code} />{/if}
<style>
	@media (min-width: 900px) { .wadah { max-width: 720px; } .pilih { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); } }
	.besar { min-height: 72px; font-size: 19px; } .darurat { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; } .darurat a { display: flex; flex-direction: column; gap: 2px; padding: 12px 8px; text-align: center; text-decoration: none; font-size: 12.5px; font-weight: 700; line-height: 1.3; background: var(--merah); color: #fff; border: var(--b); border-radius: 16px; } .darurat b { font-size: 26px; line-height: 1.1; }
</style>
