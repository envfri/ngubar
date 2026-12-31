<script lang="ts">
	import IsiLinkedin from '#lib/ui/IsiLinkedin.svelte';
	import { onMount, untrack } from 'svelte';
	import { bacaKota } from '#lib/ui/kota.ts';
	import { enhance } from '$app/forms';
	import Gender from '#lib/ui/Gender.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import Lembar from '#lib/ui/Lembar.svelte';
	import Peta from '#lib/ui/Peta.svelte';
	import Turnstile from '#lib/ui/Turnstile.svelte';
	import { alamatRingkas, AUDIENCE, jarakKm, TAGS, teksJarak, teksTempat } from '#lib/shared/rules.ts';
	import { dariJam, hariLengkap, jamZona, rentang, tglZona, zonaPerangkat, type Zona } from '#lib/shared/time.ts';
	type K = { id: string; name: string; area: string; city: string; tz: Zona; address: string; km?: number | null; partner?: boolean; foto?: string | null; lat?: number; lng?: number; cocok?: number };
	let { data, form } = $props();
	const init = untrack(() => data), pad = (n: number) => String(n).padStart(2, '0');
	const menit = (s: string) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; }, teksJam = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
	const awal = init.awal;
	/** Saran waktu: jam bulat berikutnya di zona kafenya; bila sudah terlalu malam, besok pukul 10. */
	function saran(z: Zona) {
		const kini = menit(jamZona(new Date(), z)), besok = kini + 120 > menit(init.batas.latest), m0 = besok ? 600 : Math.max(menit(init.batas.earliest), Math.ceil((kini + 30) / 60) * 60);
		return { tanggal: tglZona(Date.now() + (awal ? 7 : besok ? 1 : 0) * 864e5, z), mulai: awal?.start ?? teksJam(m0), selesai: awal?.end ?? teksJam(m0 + 60) };
	}
	const s0 = saran(init.kafe?.tz ?? 'WIB');
	let kafe = $state<K | null>(init.kafe), kategori = $state(init.kategori.find((k) => k.status === 'active')?.id ?? ''), tanggal = $state(s0.tanggal), zonaAwal = $state<Zona>('WIB'), disentuh = $state(false);
	let mulai = $state(s0.mulai), selesai = $state(s0.selesai), audience = $state(init.awal?.audience ?? 'bebas'), guests = $state(init.awal?.guests ?? init.tamuBawaan), tag = $state(init.awal?.tag ?? 'santai'), description = $state(init.awal?.description ?? '');
	let cariBuka = $state(false), q = $state(''), hasil = $state<K[]>([]), mencari = $state(false), pos = $state<{ lat: number; lng: number } | null>(null), sibuk = $state(false);
	let usul = $state(false), uNama = $state(''), uAlamat = $state(''), uTitik = $state<{ lat: number; lng: number } | null>(null), uPesan = $state(''), uOk = $state(false);
	// Di HP papan ketik tidak langsung dibuka, supaya kafe terdekat terlihat dulu.
	const ketikLangsung = typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches;
	const teksWaktu = $derived.by(() => { const a = dariJam(tanggal, mulai, z), b = dariJam(tanggal, selesai, z); return a && b && b > a ? `${hariLengkap(a, z)} · ${rentang(a, b, z)}` : ''; });
	const z = $derived(kafe?.tz ?? zonaAwal);
	const sarankan = () => { if (!disentuh) ({ tanggal, mulai, selesai } = saran(z)); };
	const pilihKafe = (k: K) => { kafe = k; cariBuka = false; sarankan(); };
	onMount(() => { if (!kafe) { zonaAwal = zonaPerangkat(); sarankan(); } });
	const e = $derived((form?.errors ?? {}) as Record<string, string>);
	let t: ReturnType<typeof setTimeout>, urut = 0;
	/** Server hanya tahu lokasi yang dibulatkan sekitar 1 km. Jarak persis dan urutannya dihitung di sini. */
	function urutkan(ks: K[]): K[] {
		if (!pos) return ks;
		const p = pos, skor = (k: K) => (k.partner && k.km! < 15 ? 4 : 0) + (k.cocok ?? 0);
		return ks.map((k) => ({ ...k, km: jarakKm(p, { lat: k.lat!, lng: k.lng! }) })).sort((a, b) => skor(b) - skor(a) || a.km! - b.km!);
	}
	function cari(tunda = 250) {
		clearTimeout(t); mencari = true;
		t = setTimeout(async () => {
			const n = ++urut, p = new URLSearchParams({ q }); const k = pos ?? bacaKota(); if (k) { p.set('lat', k.lat.toFixed(2)); p.set('lng', k.lng.toFixed(2)); }
			try { const r = await fetch(`/api/kafe?${p}`); if (n === urut && r.ok) { const j = await r.json(); hasil = urutkan(j.kafe); } } catch { /* biarkan hasil lama */ }
			if (n === urut) mencari = false;
		}, tunda);
	}
	function bukaCari() { cariBuka = true; usul = false; cari(0); navigator.geolocation?.getCurrentPosition((p) => { pos = { lat: p.coords.latitude, lng: p.coords.longitude }; cari(0); }, () => {}, { maximumAge: 300000, timeout: 8000 }); }
	function kilat() { disentuh = true; tanggal = tglZona(Date.now(), z); const n = Math.floor(menit(jamZona(new Date(), z)) / 5) * 5; mulai = teksJam(n); selesai = teksJam(Math.min(n + 60, menit(data.batas.latest))); }
	async function kirimUsul(ev: SubmitEvent) {
		ev.preventDefault(); uPesan = '';
		try { const r = await fetch('/api/kafe', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: uNama, address: uAlamat, ...uTitik }) }), j = await r.json(); uOk = j.ok; uPesan = j.message; } catch { uPesan = 'Belum terkirim. Coba lagi.'; }
	}
	const berdua = $derived(guests === 1);
</script>
<svelte:head><title>Buat ajakan · {data.situs.nama}</title></svelte:head>
<main class="halaman wadah">
	<div class="kepala"><a class="ikon" href="/" aria-label="Batal, kembali ke peta"><Icon n="tutup" /></a><h1>Buat ajakan</h1></div>
	{#if data.halangan}<p class="pesan salah">{data.halangan}</p>
	{:else if data.linkedin}
		<section class="kotak angkat tumpuk"><h2>LinkedIn dulu, ya</h2><p>{data.linkedin.message}</p>
			{#if data.linkedin.isi}<IsiLinkedin nama={data.namaLengkap} tombol="Simpan dan lanjut" />{/if}<a class="teks" href="/">Lihat ajakan orang lain dulu</a></section>
	{:else}
		{#if form?.message}<p class="pesan salah" role="alert">{form.message}{#if form.fix} <a href="/akun#linkedin">Isi LinkedIn</a>{/if}</p>{/if}
		<form method="POST" class="isi" {@attach enhance(() => { sibuk = true; return async ({ update }) => { await update({ reset: false }); sibuk = false; }; })}>
			<input type="hidden" name="kafe" value={kafe?.id ?? ''} /><input type="hidden" name="kategori" value={kategori} /><input type="hidden" name="guests" value={guests} />
			<div class="kol">
			{#if data.kategori.length > 1}<div class="baris bungkus">{#each data.kategori as k (k.id)}{#if k.status === 'active'}<button type="button" class="chip" aria-pressed={kategori === k.id} onclick={() => (kategori = k.id)}>{k.name}</button>{:else}<span class="chip segera">{k.name.replace('Ngumpul Bareng ', '')} · segera</span>{/if}{/each}</div>{/if}
			<div class="isian"><span>Di mana?</span>
				<button type="button" class="kafe" onclick={bukaCari}><span class="p"><Icon n="pin" /></span><span class="mulur">{#if kafe}<b>{kafe.name}</b><br /><span class="mini redup">{teksTempat(kafe.area, kafe.city)}</span>{:else}<b>Pilih kafe</b><br /><span class="mini redup">Cari nama kafe atau area</span>{/if}</span><u>{kafe ? 'Ganti' : 'Cari'}</u></button>
				{#if e.place}<span class="salah">{e.place}</span>{/if}</div>
			<div class="tumpuk rapat">
				<div class="baris antara"><span class="isian">Kapan?</span><button type="button" class="chip" style="min-height:36px" onclick={kilat}><Icon n="petir" s={15} />Aku lagi di sana</button></div>
				<div class="g3" oninput={() => (disentuh = true)}><label class="isian tgl">Tanggal<input type="date" name="tanggal" bind:value={tanggal} min={tglZona(Date.now(), z)} max={tglZona(Date.now() + data.maksHari * 864e5, z)} required /></label><label class="isian">Mulai<input type="time" name="mulai" bind:value={mulai} step="300" required /></label><label class="isian">Selesai<input type="time" name="selesai" bind:value={selesai} step="300" required /></label></div>
				{#if teksWaktu}<b class="kecil">{teksWaktu}</b>{/if}
				{#if e.time}<span class="salah">{e.time}</span>{:else}<span class="mini redup" style="font-weight:600">Antara {data.batas.earliest.replace(':', '.')} dan {data.batas.latest.replace(':', '.')} {z}{kafe && z !== zonaAwal ? ' (waktu kafenya)' : ''}, paling lama {data.batas.maxHours} jam.</span>{/if}
			</div>
			<fieldset class="isian"><legend>Terbuka untuk</legend><div class="tiga">{#each Object.entries(AUDIENCE) as [k, l] (k)}<label class="pil"><input type="radio" name="audience" value={k} bind:group={audience} />{l.replace('Khusus c', 'C')}</label>{/each}</div>{#if e.audience}<span class="salah">{e.audience}</span>{/if}<span class="bantu">Yang mau gabung melihat nama depan, umur, dan gendermu <Gender g={data.gender} s={18} /></span></fieldset>
			</div><div class="kol">
			<div class="kotak baris antara" style="padding:12px 14px"><div class="mulur"><b>Berapa orang yang boleh gabung?</b><br /><span class="mini redup" style="font-weight:600">{berdua ? 'Berdua saja.' : `Total ${guests + 1} orang dengan kamu.`}</span></div>
				<div class="baris" style="gap:4px"><button type="button" class="ikon tm" aria-label="Kurangi" disabled={guests <= 1} onclick={() => guests--}>−</button><output class="n">{guests}</output><button type="button" class="ikon tm k" aria-label="Tambah" disabled={guests >= data.batas.maxGuests} onclick={() => guests++}>+</button></div></div>
			{#if e.guests}<span class="salah">{e.guests}</span>{/if}
			<fieldset class="isian"><legend>Mau ngapain?</legend><div class="baris bungkus" style="gap:8px">{#each Object.entries(TAGS) as [k, l] (k)}<label class="chip pilih"><input type="radio" name="tag" value={k} bind:group={tag} />{l}</label>{/each}</div></fieldset>
			<label class="isian">Ceritakan singkat<textarea name="description" rows="2" maxlength="140" bind:value={description} placeholder="Temenin ngopi santai."></textarea>{#if e.description}<span class="salah">{e.description}</span>{/if}<span class="bantu">{140 - description.length} karakter lagi. Jangan tulis nomor HP atau akun medsos.</span></label>
			<label class="centang"><input type="checkbox" name="setujui" />Aku mau menyetujui dulu siapa yang gabung</label>
			<label class="centang"><input type="checkbox" name="ulang" />Ulangi tiap minggu di tempat dan jam yang sama</label>
			<Turnstile sitekey={data.sitekey} />
			<button class="btn utama" disabled={sibuk || !kafe}>{sibuk ? 'Menerbitkan…' : 'Terbitkan ajakan'}</button>
			<p class="mini redup" style="text-align:center">Setelah terbit, tempat dan jam tidak bisa diubah.</p>
			</div>
		</form>
	{/if}
</main>

<Lembar bind:buka={cariBuka} judul={usul ? 'Usulkan kafe' : 'Pilih kafe'} penuh={!usul}>
	{#if !usul}
		<!-- svelte-ignore a11y_autofocus -->
		<input class="polos" type="search" placeholder="Nama kafe atau area" aria-label="Cari kafe" bind:value={q} oninput={() => cari()} autofocus={ketikLangsung} />
		<div class="hasil" aria-busy={mencari}>
			{#each hasil as k (k.id)}<button type="button" onclick={() => pilihKafe(k)}>{#if k.foto}<img src={k.foto} alt="" width="48" height="48" loading="lazy" />{/if}<span class="mulur"><b>{k.name}</b>{#if k.partner} <span class="tanda biru">Sahabat</span>{/if}<br /><span class="mini redup alamat">{alamatRingkas(k)}</span></span>{#if k.km != null}<span class="mini" style="font-weight:700;white-space:nowrap">{teksJarak(k.km)}</span>{/if}</button>
			{:else}<p class="redup">{mencari ? 'Mencari…' : 'Tidak ketemu. Coba nama lain atau nama areanya.'}</p>{/each}
			{#if hasil.length >= 60}<p class="mini redup" style="padding:12px 6px">Ini 60 yang teratas. Ketik nama kafenya, misalnya “kenangan tebet”, untuk mempersempit.</p>{/if}
		</div>
		{#if data.usul}<button type="button" class="teks" style="align-self:flex-start" onclick={() => { usul = true; uNama = q; uOk = false; uPesan = ''; }}>Kafenya tidak ada? Usulkan</button>{/if}
	{:else if uOk}<p class="pesan oke">{uPesan}</p><button type="button" class="btn" onclick={() => (usul = false)}>Pilih kafe lain dulu</button>
	{:else}
		<form class="tumpuk" onsubmit={kirimUsul}>
			<label class="isian">Nama kafe<input bind:value={uNama} required minlength="3" maxlength="70" /></label><label class="isian">Alamat<input bind:value={uAlamat} required maxlength="160" /></label>
			<div class="isian"><span>Ketuk lokasinya di peta</span><div class="mini-peta"><Peta style={data.peta.style} center={pos ?? bacaKota() ?? data.peta.pusat} zoom={14} onketuk={(p) => (uTitik = p)} titik={uTitik ? [{ id: 'baru', ...uTitik, label: uNama || 'Di sini', aria: 'Lokasi usulan' }] : []} /></div>{#if pos && !uTitik}<button type="button" class="teks" style="align-self:flex-start" onclick={() => (uTitik = pos)}>Pakai lokasiku sekarang</button>{/if}</div>
			{#if uPesan}<p class="pesan salah">{uPesan}</p>{/if}
			<div class="baris"><button type="button" class="btn" onclick={() => (usul = false)}>Kembali</button><button class="btn utama mulur" disabled={!uTitik}>Kirim usulan</button></div>
			<p class="mini redup">Admin memeriksa dulu supaya hanya tempat umum yang muncul. Kamu dapat kabar setelah disetujui.</p>
		</form>
	{/if}
</Lembar>
<style>
	.isi, .kol { display: flex; flex-direction: column; gap: clamp(11px, 2dvh, 18px); }
	@media (min-width: 720px) { .wadah { max-width: 1080px; } .isi { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px; align-items: start; } .kol { padding: clamp(14px, 2.6dvh, 24px); background: #fbfcf8; border: var(--b); border-radius: 22px; } }
	fieldset { border: 0; padding: 0; margin: 0; } legend { padding: 0; margin-bottom: 6px; }
	.kafe { display: flex; align-items: center; gap: 12px; width: 100%; padding: 10px 12px; text-align: left; background: var(--putih); border: var(--b); border-radius: var(--r); font-size: 15px; font-weight: 600; line-height: 1.35; } .kafe u { font-weight: 800; font-size: 13.5px; } .p { width: 40px; height: 40px; flex: none; border-radius: 12px; background: var(--kuning); border: var(--b); display: grid; place-items: center; }
	.g3 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; } .tgl { grid-column: span 2; } @media (min-width: 560px) { .g3 { grid-template-columns: 1.4fr 1fr 1fr; } .tgl { grid-column: auto; } }
	.tiga { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; } .pil { display: flex; align-items: center; justify-content: center; min-height: 48px; background: var(--putih); border: var(--b); border-radius: var(--r); font-weight: 800; font-size: 14.5px; cursor: pointer; }
	.pil input, .pilih input { position: absolute; opacity: 0; } .pil:has(:checked), .pilih:has(:checked) { background: var(--tinta); color: var(--kuning); } .pil:has(:focus-visible), .pilih:has(:focus-visible) { outline: 3px solid #2563eb; outline-offset: 2px; } .pilih { cursor: pointer; }
	.tm { font-size: 20px; font-weight: 800; } .tm.k { background: var(--kuning); } .tm:disabled { opacity: 0.4; } .n { width: 32px; text-align: center; font-size: 20px; font-weight: 800; }
	.hasil { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; margin: 0 -6px; } .hasil button { display: flex; align-items: center; gap: 10px; width: 100%; text-align: left; padding: 11px 6px; min-height: 60px; background: none; border: 0; border-bottom: 1.5px solid var(--garis); line-height: 1.35; } .hasil button:hover { background: var(--putih); }
	.alamat { display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
	.hasil img { border-radius: 10px; object-fit: cover; flex: none; }
	.mini-peta { position: relative; height: clamp(120px, 24dvh, 220px); border: var(--b); border-radius: var(--r); overflow: hidden; }
	.g3 input { min-width: 0; } @media (max-width: 359px) { .g3 input { padding-inline: 8px; font-size: 14.5px; } } @media (min-width: 720px) { .g3 { grid-template-columns: repeat(2, minmax(0, 1fr)); } .tgl { grid-column: span 2; } }
</style>
