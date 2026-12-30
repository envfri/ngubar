<script lang="ts">
	import { onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import Avatar from '#lib/ui/Avatar.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import KabariAku from '#lib/ui/KabariAku.svelte';
	import Lembar from '#lib/ui/Lembar.svelte';
	import { lalu } from '#lib/shared/time.ts';
	let { data, form } = $props();
	let kabari = $state(false);
	let hapus = $state(false), pratinjau = $state<string | null>(null), hapusFoto = $state(false), push = $state<'cek' | 'aktif' | 'mati' | 'tolak' | 'ios' | 'tidak'>('cek'), pasang = $state<any>(null), pushSalah = $state('');
	const LABEL: Record<string, string> = { google: 'Google', linkedin: 'LinkedIn' }, JENIS: Record<string, string> = { warning: 'Peringatan', restrict: 'Dibatasi', suspend: 'Ditangguhkan', close: 'Ditutup' };
	const GALAT: Record<string, string> = { dipakai: 'Akun itu sudah dipakai pengguna lain.', 'sudah-ada': 'Kamu sudah menghubungkan akun lain dari penyedia itu.', batal: 'Kamu membatalkan proses menghubungkan.', gagal: 'Akun belum berhasil dihubungkan. Coba lagi.', ditolak: 'Akun itu tidak bisa dipakai di sini.' };
	const punya = (p: string) => data.ids.find((i) => i.p === p);
	onMount(() => {
		const b = (e: Event) => { e.preventDefault(); pasang = e; }; window.addEventListener('beforeinstallprompt', b);
		(async () => {
			const ios = /iphone|ipad/i.test(navigator.userAgent), app = matchMedia('(display-mode: standalone)').matches;
			if (!('serviceWorker' in navigator) || !('PushManager' in window)) push = ios && !app ? 'ios' : 'tidak';
			else if (Notification.permission === 'denied') push = 'tolak';
			else push = (await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()) ? 'aktif' : 'mati';
		})();
		return () => window.removeEventListener('beforeinstallprompt', b);
	});
	async function nyalakan() {
		pushSalah = '';
		try {
			if ((await Notification.requestPermission()) !== 'granted') { push = 'tolak'; return; }
			const reg = await navigator.serviceWorker.ready, s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: data.vapid });
			const r = await fetch('/api/push', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(s) });
			if (!r.ok) throw new Error(await r.text());
			push = 'aktif';
		} catch (e) { console.error(e); pushSalah = 'Notifikasi belum bisa dinyalakan di perangkat ini. Coba lagi nanti.'; }
	}
	async function matikan() { const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); if (s) { await fetch('/api/push', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: s.endpoint }) }); await s.unsubscribe(); } push = 'mati'; }
</script>
<svelte:head><title>Akun · {data.situs.nama}</title></svelte:head>
<main class="halaman">
	<div class="baris antara"><h1>Akun</h1><a class="btn kecil" href="/notifikasi"><Icon n="lonceng" s={16} />Notifikasi{#if data.lencana.notif} ({data.lencana.notif}){/if}</a></div>
	{#if form?.ok}<p class="pesan oke" role="status">{form.ok}</p>{/if}
	{#if data.tertaut}<p class="pesan oke" role="status">Akun berhasil dihubungkan.</p>{/if}
	{#if data.galat}<p class="pesan awas" role="alert">{GALAT[data.galat] ?? GALAT.gagal}</p>{/if}
	{#each data.sanksi as s (s.id)}<div class="pesan salah"><b>{JENIS[s.kind]}</b> · {lalu(s.at)}<br />{s.reason}{#if data.kontak}<br /><a href="mailto:{data.kontak}">Minta ditinjau ulang</a>{/if}</div>{/each}

	{#if data.saya}<a class="kotak baris" href="/u/{data.saya.id}" style="text-decoration:none"><Avatar u={data.saya} s={52} /><span class="mulur"><b>{data.saya.nama}, {data.saya.umur}</b><br /><span class="kecil redup">Lihat profil dan riwayatmu</span></span></a><a class="kotak baris" href="/u/{data.saya.id}/paspor" style="text-decoration:none"><span class="cap"><Icon n="cangkir" s={26} /></span><span class="mulur"><b>Paspor kafe</b><br /><span class="kecil redup">Kumpulkan stempel dari tiap kafe</span></span></a>{/if}

	<section class="kotak tumpuk"><h2>Akun terhubung</h2>
		{#if data.sandi}<div class="baris antara"><span class="mulur"><b>Email dan kata sandi</b><br /><span class="mini redup">{data.akun.email}</span></span><a class="btn kecil" href="/sandi">Ganti kata sandi</a></div>{/if}
		{#each ['linkedin', 'google'] as p (p)}{const a = $derived(punya(p))}<div class="baris antara"><span class="mulur"><b>{LABEL[p]}</b><br /><span class="mini redup">{a?.nama ?? 'Belum terhubung'}</span></span>{#if a}<span class="tanda hijau"><Icon n="centang" s={13} />Terhubung</span>{:else if p === 'google' ? data.google : data.linkedin}<a class="btn kecil utama" href="/auth/{p}" data-sveltekit-reload>Hubungkan</a>{:else}<span class="mini redup">Belum tersedia</span>{/if}</div>{/each}
		{#if data.trust?.match === 'matched' || data.trust?.match === 'approved'}<p class="pesan oke kecil">Nama cocok. Kamu bisa membuat ajakan dan ngopi berdua.</p>
		{:else if data.trust?.match === 'mismatch'}<p class="pesan awas kecil">Nama di akunmu berbeda-beda. Admin sedang meninjau. Kalau salah ketik, samakan nama di Google atau LinkedIn, lalu keluar dan masuk lagi.</p>
		{:else if data.trust?.match === 'rejected'}<p class="pesan salah kecil">Nama belum bisa dicocokkan. Samakan nama di Google dan LinkedIn, lalu keluar dan masuk lagi.</p>
		{:else if data.perluCocok}<p class="mini redup">Hubungkan keduanya dengan nama yang sama untuk membuat ajakan atau ngopi berdua.</p>{/if}
		<p class="mini redup">Tanda ini berarti kamu menguasai dua akun dengan nama yang sama. Bukan verifikasi identitas resmi.</p></section>

	<form class="kotak tumpuk" method="POST" action="?/profil" enctype="multipart/form-data" {@attach enhance(() => async ({ update }) => { await update({ reset: false }); pratinjau = null; hapusFoto = false; })}><h2>Profil</h2>
		<div class="baris"><Avatar u={{ inisial: data.saya?.inisial ?? '', id: data.saya?.id, avatar: hapusFoto ? null : (pratinjau ?? data.saya?.avatar ?? null) }} s={64} /><label class="btn kecil">Ganti foto<input class="sr" type="file" name="foto" accept="image/*" onchange={(e) => { const f = e.currentTarget.files?.[0]; pratinjau = f ? URL.createObjectURL(f) : null; hapusFoto = false; }} /></label>{#if data.saya?.avatar && !hapusFoto}<button type="button" class="teks" onclick={() => { hapusFoto = true; pratinjau = null; }}>Hapus</button>{/if}<input type="hidden" name="hapus" value={hapusFoto ? '1' : ''} /></div>
		<label class="isian">Bio<textarea name="bio" rows="2" maxlength="160" placeholder="Desainer produk. Suka kopi susu dan film.">{data.akun.bio}</textarea></label>
		<label class="isian">Area<input name="kota" maxlength="60" value={data.akun.kota} placeholder="Jakarta Selatan" /></label>
		{#if form?.profil}<p class="salah" role="alert">{form.profil}</p>{/if}<button class="btn utama">Simpan profil</button>
		<p class="mini redup">Nama ({data.akun.nama}), email ({data.akun.email}), nomor HP ({data.akun.nomor}), tanggal lahir, dan gender hanya bisa diubah admin{#if data.kontak} lewat <a href="mailto:{data.kontak}">{data.kontak}</a>{/if}.</p></form>

	<section class="kotak tumpuk"><h2>Notifikasi</h2>
		{#if data.kabari}<button class="btn" onclick={() => (kabari = true)}><Icon n="lonceng" />Kabari aku ajakan baru di area{data.area ? ` (${data.area})` : ''}</button>{/if}
		{#if push === 'aktif'}<div class="baris antara"><span>Perangkat ini menerima notifikasi.</span><button class="btn kecil" onclick={matikan}>Matikan</button></div>
		{:else if push === 'mati'}<button class="btn utama" onclick={nyalakan}><Icon n="lonceng" />Nyalakan di perangkat ini</button>
		{:else if push === 'tolak'}<p class="pesan awas kecil">Notifikasi diblokir browser. Izinkan lewat pengaturan situs, lalu muat ulang.</p>
		{:else if push === 'ios'}<p class="pesan kecil">Di iPhone, ketuk tombol Bagikan lalu <b>Tambahkan ke Layar Utama</b>. Buka dari ikonnya untuk menyalakan notifikasi.</p>
		{:else if push === 'tidak'}<p class="mini redup">Browser ini belum mendukung notifikasi.</p>{/if}
		{#if pushSalah}<p class="salah" role="alert">{pushSalah}</p>{/if}
		{#if pasang}<button class="btn" onclick={async () => { await pasang.prompt(); pasang = null; }}><Icon n="unduh" />Pasang sebagai aplikasi</button>{/if}
		<form method="POST" action="?/notif" class="tumpuk" style="gap:10px" {@attach enhance(() => async ({ update }) => update({ reset: false }))}><label class="centang"><input type="checkbox" name="push" checked={data.akun.push} disabled={!data.kanal.push} />Kirim lewat push</label><label class="centang"><input type="checkbox" name="email" checked={data.akun.surel} disabled={!data.kanal.email} />Kirim lewat email</label><p class="mini redup">WhatsApp menyusul.</p><button class="btn">Simpan pilihan</button></form></section>

	{#if data.blokir.length}<section class="kotak tumpuk"><h2>Diblokir</h2>{#each data.blokir as b (b.id)}<form method="POST" action="?/bukaBlokir" {@attach enhance()} class="baris antara"><input type="hidden" name="id" value={b.id} />{b.nama}<button class="btn kecil">Buka blokir</button></form>{/each}</section>{/if}

	<section class="kotak tumpuk"><h2>Data dan keamanan</h2>
		<a class="btn" href="/akun/data" download data-sveltekit-reload><Icon n="unduh" />Unduh dataku</a>
		<form method="POST" action="/keluar"><button class="btn penuh">Keluar</button></form>
		<form method="POST" action="?/keluarSemua" {@attach enhance()}><button class="teks">Keluar dari semua perangkat</button></form>
		<button class="teks" style="color:var(--merah);align-self:flex-start" onclick={() => (hapus = true)}>Hapus akun</button></section>
	<nav class="baris bungkus mini" aria-label="Dokumen" style="gap:6px 16px"><a href="/legal/aturan-main">Aturan Main</a><a href="/legal/privasi">Privasi</a><a href="/legal/tanggung-jawab">Tanggung Jawab</a><a href="/legal/tips-aman">Tips Aman</a>{#if data.situs.donasi}<a href="/donasi">Donasi</a>{/if}{#if data.saya?.admin}<a href="/admin" data-sveltekit-reload>Admin</a>{/if}</nav>
</main>
{#if data.kabari}<KabariAku bind:buka={kabari} />{/if}
<Lembar bind:buka={hapus} judul="Hapus akun?">
	<p>Profil, riwayat, foto, dan pesanmu dihapus permanen. Ajakan yang masih terbuka dibatalkan dan pesertanya dikabari.</p>
	<form method="POST" action="?/hapus" {@attach enhance()} class="tumpuk"><label class="isian">Ketik HAPUS untuk melanjutkan<input name="yakin" autocomplete="off" required /></label>{#if form?.hapus}<p class="salah" role="alert">{form.hapus}</p>{/if}<button class="btn bahaya">Hapus akunku</button></form>
</Lembar>
<style>.cap { width: 52px; height: 52px; border-radius: 50%; background: var(--kuning); border: var(--b); display: grid; place-items: center; flex: none; }</style>
