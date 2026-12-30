<script lang="ts">
	import { enhance } from '$app/forms';
	import { lalu } from '#lib/shared/time.ts';
	let { data, form } = $props();
	type K = keyof typeof data.ada;
	const G: { j: string; d: string; k: [K, string][]; uji?: [string, string] }[] = $derived([
		{ j: 'Google', d: `Buat OAuth client jenis Web di Google Cloud Console, dan daftarkan alamat balik: ${data.origin}/auth/google/callback`, k: [['GOOGLE_CLIENT_ID', 'Client ID'], ['GOOGLE_CLIENT_SECRET', 'Client secret']] },
		{ j: 'Mailketing', d: `${data.dari ? `Mengirim dari ${data.dari}.` : 'Isi alamat pengirim di Konfigurasi.'} Token ada di Mailketing, menu Pengaturan, API Email.`, k: [['MAILKETING_TOKEN', 'API token v2']], uji: ['email', 'Kirim email uji'] },
		{ j: 'Foto Google Maps', d: `Foto kafe tampil langsung dari Google, tidak disimpan. Bulan ini ${data.foto.n.toLocaleString('id-ID')} dari batas ${data.foto.batas.toLocaleString('id-ID')} tampilan; 10.000 pertama gratis. Di Google Cloud, aktifkan Maps JavaScript API, Places UI Kit, dan Places API (New), lalu batasi kunci ke situs ${data.origin}/* karena kunci ini terlihat di browser.`, k: [['GOOGLE_MAPS_KEY', 'API key']] },
		{ j: 'Cloudflare Turnstile', d: 'Buat widget di dasbor Cloudflare dan masukkan domain situs ini.', k: [['TURNSTILE_SITE_KEY', 'Site key'], ['TURNSTILE_SECRET', 'Secret key']] },
		{ j: 'Cloudflare R2', d: 'Opsional. Tanpa ini foto disimpan di disk server. Token cukup diberi izin Object Read & Write untuk satu bucket.', k: [['R2_ACCOUNT_ID', 'Account ID'], ['R2_BUCKET', 'Nama bucket'], ['R2_ACCESS_KEY_ID', 'Access key ID'], ['R2_SECRET_ACCESS_KEY', 'Secret access key']], uji: ['r2', 'Uji R2'] }
	]);
</script>
<svelte:head><title>Integrasi · Admin</title></svelte:head>
<div><h1>Integrasi</h1><p class="redup">Kunci disimpan terenkripsi dan tidak pernah ditampilkan lagi. Kosongkan kolom yang tidak ingin diubah.</p></div>
{#if form?.ok}<p class="pesan oke" role="status">{form.ok}</p>{/if}{#if form?.message}<p class="pesan salah" role="alert">{form.message}</p>{/if}
{#snippet kartu(g: (typeof G)[number])}{const siap = $derived(g.k.every(([k]) => data.ada[k]))}<section class="kotak tumpuk"><div class="baris antara"><h2>{g.j}</h2><span class={['tanda', siap ? 'hijau' : 'kuning']}>{siap ? 'Terisi' : 'Belum lengkap'}</span></div><p class="kecil redup">{g.d}</p>
	<form method="POST" action="?/simpan" class="tumpuk" autocomplete="off" {@attach enhance()}>{#each g.k as [k, l] (k)}<label class="isian">{l}<input name={k} type="password" autocomplete="new-password" placeholder={data.ada[k] === 'db' ? 'Tersimpan. Isi untuk mengganti.' : data.ada[k] === 'env' ? 'Dari berkas .env. Isi untuk menimpa.' : 'Belum diisi'} /></label>{#if data.ada[k] === 'db'}<label class="centang kecil"><input type="checkbox" name="hapus.{k}" />Hapus {l} yang tersimpan</label>{/if}{/each}<button class="btn utama">Simpan {g.j}</button></form>
	{#if g.uji}<form method="POST" action="?/{g.uji[0]}" {@attach enhance()}><button class="btn penuh" disabled={!siap}>{g.uji[1]}</button></form>{/if}</section>{/snippet}
<!-- R2 paling tinggi, jadi ditaruh terakhir supaya kolomnya seimbang. -->
<div class="susun">{#each G.filter((x) => x.j !== 'Cloudflare R2') as g (g.j)}{@render kartu(g)}{/each}
	{#if data.ada.MAILKETING_TOKEN}<section class="kotak tumpuk"><div class="baris antara"><h2>Kesehatan email</h2><span class={['tanda', data.surel.galat || data.pengirim?.sah === false || data.kredit === 0 ? 'merah' : 'hijau']}>{data.surel.galat || data.pengirim?.sah === false || data.kredit === 0 ? 'Perlu dicek' : 'Baik'}</span></div>
		{#if data.surel.galat}<p class="pesan salah kecil">Pengiriman terakhir gagal {lalu(data.surel.galat.at)}. {data.surel.galat.detail}</p>{/if}
		{#if data.pengirim?.sah === false}<p class="pesan awas kecil">Domain {data.dari.split('@')[1]} belum terverifikasi di Mailketing. Tambahkan di menu Add Domain, lalu pasang catatan DNS yang diminta.{#if data.pengirim.daftar.length} Yang sudah terverifikasi: {data.pengirim.daftar.join(', ')}.{/if}</p>{/if}
		<div><div class="atur"><span>Sisa kredit</span><span>{data.kredit === null ? 'Tidak terbaca' : data.kredit.toLocaleString('id-ID')}</span></div><div class="atur"><span>Terkirim, 7 hari</span><span>{data.surel.terkirim}</span></div><div class="atur"><span>Gagal, 7 hari</span><span>{data.surel.gagal}</span></div><div class="atur"><span>Mental, 7 hari<small>Alamat yang dihentikan: {data.surel.mati}</small></span><span>{data.surel.mental}</span></div></div>
		<label class="isian">Alamat webhook<input readonly value={data.webhook} onclick={(e) => e.currentTarget.select()} /><span class="bantu">Tempel di Mailketing, menu Integrations, Webhook, untuk <b>Bounce</b> dan <b>Unsubscribe</b>. Jangan dibagikan.</span></label></section>{/if}
	<section class="kotak tumpuk"><div class="baris antara"><h2>Push PWA</h2><span class="tanda hijau">Siap</span></div><p class="kecil redup">Kuncinya dibuat otomatis. Nyalakan notifikasi di halaman Akun dulu, lalu uji.</p><form method="POST" action="?/push" {@attach enhance()}><button class="btn penuh">Kirim push uji</button></form></section>
	<section class="kotak tumpuk"><div class="baris antara"><h2>WhatsApp</h2><span class="tanda">Menyusul</span></div><p class="kecil redup">Nomor HP pengguna sudah dikumpulkan. Pengiriman otomatis lewat WhatsApp Cloud API berbayar per pesan.</p></section>
	{#each G.filter((x) => x.j === 'Cloudflare R2') as g (g.j)}{@render kartu(g)}{/each}</div>
