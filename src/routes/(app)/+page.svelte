<script lang="ts">
	import Kosong from '#lib/ui/Kosong.svelte';
	import { onMount, tick } from 'svelte';
	import { invalidate } from '$app/navigation';
	import Avatar from '#lib/ui/Avatar.svelte';
	import Gender from '#lib/ui/Gender.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import KabariAku from '#lib/ui/KabariAku.svelte';
	import { bacaKota, diKota, kotaDi, simpanKota, type Kota } from '#lib/ui/kota.ts';
	import Peta, { type KafePeta } from '#lib/ui/Peta.svelte';
	import PilihKota from '#lib/ui/PilihKota.svelte';
	import Trust from '#lib/ui/Trust.svelte';
	import { alamatRingkas, AUDIENCE, jarakKm, TAGS, teksJarak, teksTempat, type Tag } from '#lib/shared/rules.ts';
	import { hariRelatif, jam, rentang, tglZona } from '#lib/shared/time.ts';
	let { data } = $props();
	let cari = $state(''), kapan = $state<'semua' | 'hari' | 'besok'>('semua'), siapa = $state<'semua' | 'bebas' | 'cewek' | 'cowok'>('semua'), dekat = $state(false);
	let saya = $state<{ lat: number; lng: number } | null>(null), lokasiGagal = $state(''), mode = $state<'peta' | 'daftar'>('peta'), pilih = $state<string | null>(null);
	let peta: Peta | undefined = $state(), sempit = $state(false), kota = $state<Kota | null>(null), bukaKota = $state(false);
	let kafe = $state<KafePeta | null>(null), tinggi = $state(0);
	const INDONESIA = { lat: -2.3, lng: 118 };
	const pusat = $derived(kota ?? (data.peta.nasional ? INDONESIA : data.peta.pusat)), jauh = $derived(!kota && data.peta.nasional);
	const semua = $derived(data.ajakan.map((a) => ({ ...a, km: saya ? jarakKm(saya, a.place) : null })));
	const hasil = $derived(semua.filter((a) => {
		const q = cari.trim().toLowerCase(), d = kapan === 'semua' ? '' : tglZona(a.startsAt, a.place.tz);
		return (!kota || diKota(a.place, kota)) && (!q || `${a.place.name} ${a.place.area} ${a.place.city} ${a.description}`.toLowerCase().includes(q)) && (kapan === 'semua' || d === tglZona(Date.now() + (kapan === 'hari' ? 0 : 864e5), a.place.tz))
			&& (siapa === 'semua' || a.audience === siapa) && (!dekat || (a.km !== null && a.km <= data.peta.radius));
	// Yang masih ada tempatnya selalu di atas.
	}).sort((a, b) => Number(b.left > 0) - Number(a.left > 0) || (dekat && a.km !== null && b.km !== null ? a.km - b.km : +a.startsAt - +b.startsAt)));
	const titik = $derived(hasil.map((a) => ({ id: a.code, lat: a.place.lat, lng: a.place.lng, redup: !a.left, label: `${hariRelatif(a.startsAt, a.place.tz) === 'Besok' ? 'Besok ' : ''}${jam(a.startsAt, a.place.tz)} · ${a.left ? `${a.left} tempat` : 'penuh'}`, aria: `${a.place.name}, ${hariRelatif(a.startsAt, a.place.tz)} ${rentang(a.startsAt, a.endsAt, a.place.tz)}, ${a.left ? `sisa ${a.left} tempat` : 'penuh'}` })));
	const terpilih = $derived(hasil.find((a) => a.code === pilih) ?? hasil[0]);
	$effect(() => { if (terpilih && terpilih.code !== pilih) pilih = terpilih.code; });
	const buka = $derived(hasil.filter((a) => a.left).length), judul = $derived(buka ? `${buka} ajakan terbuka` : hasil.length ? 'Semua ajakan penuh' : 'Belum ada ajakan');
	const kosong = $derived(kota ? `Belum ada ajakan di ${kota.name}` : 'Belum ada ajakan');
	/** Di sekitar pengguna bila ia ada di kota ini, kalau tidak di tengah kotanya. */
	const keTengah = () => (saya && kota && diKota({ ...saya, city: '' }, kota) ? peta?.kePosisi(saya, 14.5) : peta?.kePosisi(pusat, jauh ? 3.6 : 12.5));
	async function setKota(k: Kota | null) {
		kota = k; simpanKota(k); pilih = null; kafe = null;
		await tick();
		// Dua pin atau lebih sudah dimuat sendiri oleh peta.
		if (hasil.length === 1) peta?.kePosisi(hasil[0].place, 13); else if (!hasil.length) keTengah();
	}
	let kabari = $state(false);
	const saring = $derived(cari || kapan !== 'semua' || siapa !== 'semua' || dekat);

	function lokasi(lalu?: () => void) {
		lokasiGagal = '';
		if (!navigator.geolocation) { lokasiGagal = 'Browser ini tidak bisa membaca lokasi.'; return; }
		// Lokasi hanya dipakai di sini untuk menghitung jarak, tidak dikirim ke server.
		navigator.geolocation.getCurrentPosition((p) => { saya = { lat: p.coords.latitude, lng: p.coords.longitude }; lalu ? lalu() : peta?.kePosisi(saya); },
			() => { lokasiGagal = 'Lokasi belum diizinkan. Nyalakan dari pengaturan browser untuk melihat jarak.'; dekat = false; }, { timeout: 10000, maximumAge: 300000 });
	}
	const kotaSekitar = async () => { if (kota) { if (!hasil.length) keTengah(); } else if (data.peta.pilihKota && saya) try { const k = await kotaDi(saya); if (k && !kota) setKota(k); } catch { /* tetap tampilkan semua */ } };
	function toggleDekat() { if (dekat) dekat = false; else if (saya) dekat = true; else lokasi(() => (dekat = true)); }
	onMount(() => {
		if (data.peta.pilihKota) kota = bacaKota();
		const mq = matchMedia('(max-width: 899px)'), ukur = () => (sempit = mq.matches);
		ukur(); mq.addEventListener('change', ukur);
		navigator.permissions?.query({ name: 'geolocation' }).then((p) => { if (p.state === 'granted') lokasi(kotaSekitar); }).catch(() => {});
		const i = setInterval(() => { if (document.visibilityState === 'visible') invalidate('app:peta'); }, 60000);
		return () => { clearInterval(i); mq.removeEventListener('change', ukur); };
	});
</script>
<svelte:head><title>Peta ajakan · {data.situs.nama}</title></svelte:head>

{#snippet kartu(a: (typeof hasil)[number], besar: boolean)}
	<div class="baris antara" style="align-items:flex-start">
		{#if a.place.foto[0]}<img class="thumb" src={a.place.foto[0]} alt="Suasana {a.place.name}" width="56" height="56" loading="lazy" />{/if}
		<div class="mulur"><h2 class="nama">{a.place.name}</h2><p class="kecil redup" style="font-weight:600">{a.km !== null && a.km < 100 ? `${a.place.area} · ${teksJarak(a.km)} dari kamu` : teksTempat(a.place.area, a.place.city)}</p></div>
		<span class={['tanda', { kuning: a.left > 0 }]}>{a.left ? `${a.left} tempat` : 'Penuh'}</span>
	</div>
	<p class="meta"><span><Icon n="jam" s={16} />{hariRelatif(a.startsAt, a.place.tz)} · {rentang(a.startsAt, a.endsAt, a.place.tz)}</span><span><Icon n="orang" s={16} />{AUDIENCE[a.audience]}</span></p>
	<p class="ket">{a.description || TAGS[a.tag as Tag]}</p>
	<div class="baris host"><Avatar u={a.host} s={36} /><span class="mulur"><b class="kecil">{a.host.nama}, {a.host.umur}</b>{' '}<Gender g={a.hostGender} s={18} /><br /><Trust u={a.host} /></span>{#if !besar}<span class="tanda">{TAGS[a.tag as Tag]}</span>{/if}</div>
	{#if a.host.bio}<p class="bio">{a.host.bio}</p>{/if}
{/snippet}

<h1 class="sr">Peta ajakan</h1>
<div class={['layar', { 'mode-daftar': mode === 'daftar' }]}>
	<section class="kolom" aria-label="Daftar ajakan">
		<div class="saring">
			<div class="baris">
				<label class="cari mulur"><Icon n="cari" /><input type="search" placeholder="Cari kafe atau area" aria-label="Cari kafe atau area" bind:value={cari} /></label>
				<button class="ikon ganti" aria-label={mode === 'peta' ? 'Tampilkan daftar' : 'Tampilkan peta'} onclick={() => (mode = mode === 'peta' ? 'daftar' : 'peta')}><Icon n={mode === 'peta' ? 'daftar' : 'peta'} /></button>
				<a class="akun" href="/akun" aria-label="Akun saya">{#if data.saya}<Avatar u={data.saya} s={48} />{/if}</a>
			</div>
			<div class="geser">
				{#if data.peta.pilihKota}<button class={['chip', 'lonceng', { nyala: !!kota }]} aria-haspopup="dialog" onclick={() => (bukaKota = true)}><Icon n="pin" s={16} fill={kota ? 'var(--kuning)' : 'none'} />{kota?.name ?? 'Pilih kota'}</button>{/if}
				{#if data.kabari}<button class={['chip', 'lonceng', { nyala: data.area > 0 }]} onclick={() => (kabari = true)}><Icon n="lonceng" s={16} fill={data.area ? 'var(--kuning)' : 'none'} />{data.area ? `${data.area} area` : 'Kabari aku'}</button>{/if}
				<button class="chip" aria-pressed={kapan === 'hari'} onclick={() => (kapan = kapan === 'hari' ? 'semua' : 'hari')}>Hari ini</button>
				<button class="chip" aria-pressed={kapan === 'besok'} onclick={() => (kapan = kapan === 'besok' ? 'semua' : 'besok')}>Besok</button>
				<button class="chip" aria-pressed={dekat} onclick={toggleDekat}>&lt; {data.peta.radius} km</button>
				<button class="chip" aria-pressed={siapa === 'bebas'} onclick={() => (siapa = siapa === 'bebas' ? 'semua' : 'bebas')}>Bebas</button>
				{#if data.saya?.gender}{const g = $derived(data.saya.gender)}<button class="chip" aria-pressed={siapa === g} onclick={() => (siapa = siapa === g ? 'semua' : g)}>{AUDIENCE[g]}</button>{/if}
				{#each data.kategori.filter((k) => k.status === 'draft') as k (k.id)}<span class="chip segera">{k.name.replace('Ngumpul Bareng ', '')} · segera</span>{/each}
			</div>
			{#if lokasiGagal}<p class="pesan awas" role="status">{lokasiGagal}</p>{/if}
		</div>
		<div class="list">
			{#if data.baru}<div class="pesan oke">Selamat datang! Pilih ajakan di peta, atau <a href="/buat">buat ajakanmu sendiri</a>. Baca dulu <a href="/legal/tips-aman">Tips Aman</a>.</div>{/if}
			<p class="hitung"><b>{judul}</b></p>
			{#each hasil as a (a.code)}
				<a class={['kotak item', { aktif: a.code === pilih }]} href="/a/{a.code}" onmouseenter={() => (pilih = a.code)} onfocus={() => (pilih = a.code)}>{@render kartu(a, false)}</a>
			{:else}
				<Kosong gambar="peta"><p>{saring ? 'Tidak ada yang cocok dengan saringanmu.' : `${kosong}. Jadilah yang pertama. Pilih kafe, tentukan jam, dan tunggu yang gabung.`}</p>
					{#if saring}<button class="btn" onclick={() => { cari = ''; kapan = 'semua'; siapa = 'semua'; dekat = false; }}>Hapus saringan</button>{:else}<a class="btn utama" href="/buat">Buat ajakan</a>{#if data.kabari}<button class="btn" onclick={() => (kabari = true)}><Icon n="lonceng" />Kabari aku kalau ada</button>{/if}{/if}{#if kota}<button class="teks" onclick={() => setKota(null)}>Lihat seluruh Indonesia</button>{/if}</Kosong>
			{/each}
		</div>
	</section>
	<section class="petak" aria-label="Peta">
		<Peta bind:this={peta} bind:pilih style={data.peta.style} center={pusat} {titik} {saya} zoom={jauh ? 3.6 : 12.5} muat kafe bind:kafePilih={kafe} padBawah={sempit ? tinggi : 0} />
		<div class="alat">
			<button class="ikon" aria-label="Ke lokasiku" onclick={() => (saya ? peta?.kePosisi(saya) : lokasi())}><Icon n="bidik" /></button>
			<button class="ikon zum" aria-label="Perbesar peta" onclick={() => peta?.zum(1)}>+</button><button class="ikon zum" aria-label="Perkecil peta" onclick={() => peta?.zum(-1)}>−</button>
		</div>
	</section>
	<section class={['lembar', { ada: kafe }]} aria-label={kafe ? 'Kafe terpilih' : 'Ajakan terpilih'} bind:offsetHeight={tinggi}>
		{#if kafe}
			<div class="baris antara" style="align-items:flex-start"><div class="mulur"><h2 class="nama">{kafe.name}</h2>{#if kafe.partner}<span class="tanda biru">Kafe sahabat</span>{/if}<p class="kecil redup">{alamatRingkas(kafe)}{saya ? ` · ${teksJarak(jarakKm(saya, kafe))}` : ''}</p></div><button class="ikon" aria-label="Tutup kafe" onclick={() => (kafe = null)}><Icon n="tutup" /></button></div>
			<div class="baris"><a class="btn utama mulur" href="/buat?kafe={kafe.id}">Ajak ngopi di sini</a><a class="ikon" style="height:48px;width:48px" href="https://www.google.com/maps/dir/?api=1&destination={kafe.lat}%2C{kafe.lng}" target="_blank" rel="noopener noreferrer" aria-label="Arah Google Maps"><Icon n="bidik" /></a></div>
		{:else if terpilih}
			<div class="baris antara"><b>{judul}</b><button class="teks" style="padding:0" onclick={() => (mode = 'daftar')}>Lihat daftar</button></div>
			<div class="kotak angkat tumpuk" style="gap:10px;padding:14px">{@render kartu(terpilih, true)}
				<div class="baris"><a class="btn utama mulur" href="/a/{terpilih.code}">{terpilih.host.id === data.saya?.id ? 'Lihat ajakanmu' : terpilih.left ? 'Lihat & gabung' : 'Lihat ajakan'}</a><a class="ikon" style="height:48px;width:48px" href="/a/{terpilih.code}/bagikan" aria-label="Bagikan ajakan"><Icon n="bagi" /></a></div></div>
		{:else}
			<b>{saring ? 'Tidak ada yang cocok' : kosong}</b>
			<p class="kecil">{saring ? 'Coba longgarkan saringannya.' : 'Titik hijau di peta adalah kafe. Ketuk salah satu untuk mengajak ngopi di sana.'}</p>
			{#if saring}<button class="btn" onclick={() => { cari = ''; kapan = 'semua'; siapa = 'semua'; dekat = false; }}>Hapus saringan</button>{:else}<div class="baris">{#if data.kabari}<button class="btn mulur" onclick={() => (kabari = true)}>Kabari aku</button>{/if}<a class="btn utama mulur" href="/buat">Buat ajakan</a></div>{/if}
		{/if}
	</section>
</div>
{#if data.kabari}<KabariAku bind:buka={kabari} />{/if}
{#if data.peta.pilihKota}<PilihKota bind:buka={bukaKota} {kota} onpilih={setKota} />{/if}

<style>
	.layar { flex: 1; position: relative; display: flex; min-height: 0; }
	.kolom { position: absolute; inset: 0; z-index: 5; pointer-events: none; display: flex; flex-direction: column; }
	.saring { pointer-events: none; padding: calc(14px + env(safe-area-inset-top)) 16px 0; display: flex; flex-direction: column; gap: 10px; }
	.saring > * { pointer-events: auto; }
	.cari { display: flex; align-items: center; gap: 10px; height: 48px; padding: 0 14px; background: var(--putih); border: var(--b); border-radius: 16px; box-shadow: var(--bayang); }
	.cari input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; font-size: 16px; font-weight: 600; } .cari:focus-within { outline: 3px solid #2563eb; outline-offset: 2px; }
	.ganti { width: 48px; height: 48px; border-radius: 16px; box-shadow: var(--bayang); } .akun { display: flex; text-decoration: none; }
	.geser { display: flex; gap: 8px; overflow-x: auto; margin: 0 -16px; padding: 2px 16px 4px; scrollbar-width: none; }
	.list { display: none; flex-direction: column; gap: 12px; }
	.petak { position: absolute; inset: 0; }
	.alat { position: absolute; right: 16px; top: calc(136px + env(safe-area-inset-top)); display: flex; flex-direction: column; gap: 8px; } .zum { display: none; font-size: 20px; font-weight: 800; }
	.lembar { position: absolute; inset: auto 0 0; z-index: 6; background: var(--latar); border-top: var(--b); border-radius: 24px 24px 0 0; padding: 14px 16px 18px; display: flex; flex-direction: column; gap: 10px; }
	.lonceng.nyala { background: #fff3d6; }
	.thumb { width: 56px; height: 56px; object-fit: cover; border: var(--b); border-radius: 12px; flex: none; }
	.nama { font-size: 17px; line-height: 1.25; } .meta { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 13.5px; font-weight: 700; } .meta span { display: flex; align-items: center; gap: 6px; }
	.ket { font-size: 14.5px; line-height: 1.45; } .host { padding-top: 10px; border-top: 1.5px dashed #b9c2ba; line-height: 1.35; }
	.bio { font-size: 13.5px; line-height: 1.4; color: var(--redup); display: -webkit-box; -webkit-line-clamp: 1; line-clamp: 1; -webkit-box-orient: vertical; overflow: hidden; } .list .bio { -webkit-line-clamp: 2; line-clamp: 2; }
	.item { display: flex; flex-direction: column; gap: 9px; text-decoration: none; } .item.aktif { box-shadow: var(--bayang); }
	.mode-daftar .petak, .mode-daftar .lembar { display: none; }
	.mode-daftar .kolom { position: static; flex: 1; min-width: 0; pointer-events: auto; } .mode-daftar .list { display: flex; flex: 1; min-height: 0; overflow-y: auto; padding: 14px 16px 24px; } .hitung { font-size: 16px; }
	/* Di HP pendek, kartu bawah cukup berisi yang perlu untuk memutuskan; selebihnya ada di halaman ajakan. */
	@media (max-width: 899px) and (max-height: 800px) { .lembar .ket, .lembar .bio { display: none; } .lembar { padding: 12px 14px 14px; gap: 8px; } .lembar .kotak { padding: 12px !important; gap: 8px !important; } .lembar .host { padding-top: 8px; } }
	@media (max-width: 899px) and (max-height: 600px) { .lembar .host { display: none; } }
	@media (min-width: 900px) {
		.kolom, .mode-daftar .kolom { position: relative; inset: auto; flex: none; width: 420px; pointer-events: auto; border-right: var(--b); background: var(--latar); }
		.saring { padding: 20px 20px 12px; } .geser { flex-wrap: wrap; margin: 0; padding: 0; overflow: visible; } .cari { box-shadow: none; } .ganti, .akun { display: none; }
		.list, .mode-daftar .list { display: flex; flex: 1; overflow-y: auto; padding: 4px 20px 24px; }
		.petak, .mode-daftar .petak { display: block; position: relative; inset: auto; flex: 1; } .lembar { display: none; } .lembar.ada { display: flex; inset: auto auto 24px 444px; width: 380px; border: var(--b); border-radius: 20px; padding: 16px; box-shadow: var(--bayang); }
		.alat { top: auto; bottom: 20px; } .zum { display: inline-flex; }
	}
</style>
