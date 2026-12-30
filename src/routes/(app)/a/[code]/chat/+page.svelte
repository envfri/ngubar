<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import { invalidate, refreshAll } from '$app/navigation';
	import Avatar from '#lib/ui/Avatar.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import Lapor from '#lib/ui/Lapor.svelte';
	import Lembar from '#lib/ui/Lembar.svelte';
	import { live, onLive } from '#lib/ui/live.svelte.ts';
	import { ALASAN_LABEL, type Alasan } from '#lib/shared/filter.ts';
	import { TOPIK } from '#lib/shared/rules.ts';
	import { hariRelatif, jam, rentang, wibDate } from '#lib/shared/time.ts';
	import type { Pesan } from '#lib/server/chat.ts';
	let { data } = $props();
	let pesan = $state<Pesan[]>(untrack(() => data.pesan)), teks = $state(''), galat = $state(''), sibuk = $state(false), tahan = $state<{ body: string; held: Alasan[] } | null>(null), bukaTahan = $state(false);
	let siapa = $state(false), topik = $state(false), lapor = $state<{ id: string; nama: string } | null>(null), bukaLapor = $state(false), besar = $state<string | null>(null), bukaFoto = $state(false);
	let kotak = $state<HTMLDivElement>()!, berkas = $state<HTMLInputElement>()!;
	const aku = $derived(data.saya!.id), lain = $derived(data.anggota.filter((id) => id !== aku).map((id) => data.orang[id]).filter(Boolean));
	let acak = $state(0);

	function tambah(p: Pesan[]) {
		const ada = new Set(pesan.map((x) => x.id)), baru = p.filter((x) => !ada.has(x.id));
		if (!baru.length) return;
		const bawah = kotak && kotak.scrollHeight - kotak.scrollTop - kotak.clientHeight < 140;
		pesan = [...pesan, ...baru].sort((a, b) => a.id - b.id);
		if (bawah || baru.some((x) => x.userId === aku)) tick().then(keBawah);
		if (baru.some((x) => x.userId && !data.orang[x.userId])) refreshAll();
	}
	const keBawah = () => kotak?.scrollTo({ top: kotak.scrollHeight });
	const api = (p = '') => `/api/ajakan/${data.code}/${p}`;
	async function susul() {
		try { const r = await fetch(api(`pesan?setelah=${pesan.at(-1)?.id ?? 0}`)); if (r.ok) tambah((await r.json()).pesan); } catch { /* coba lagi nanti */ }
	}
	const baca = () => { if (document.visibilityState === 'visible' && pesan.length) fetch('/api/baca', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kode: data.code, id: pesan.at(-1)!.id }) }).then(() => invalidate('app:lencana')).catch(() => {}); };
	onMount(() => {
		keBawah();
		const off = onLive((e) => {
			if (e.type === 'pesan' && e.code === data.code) { tambah([e.pesan]); baca(); if (e.pesan.kind === 'system') refreshAll(); }
			else if (e.type === 'sambung-lagi') susul();
		});
		const vis = () => { if (document.visibilityState === 'visible') { susul(); baca(); } };
		document.addEventListener('visibilitychange', vis);
		// Cadangan bila WebSocket terhalang jaringan.
		const i = setInterval(() => { if (!live.up) susul(); }, 8000);
		return () => { off(); clearInterval(i); document.removeEventListener('visibilitychange', vis); };
	});
	async function kirim(body: object, bersih = false) {
		sibuk = true; galat = '';
		try {
			const r = await fetch(api('pesan'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }), j = await r.json();
			if (j.ok) { tambah([j.pesan]); if (bersih) teks = ''; bukaTahan = false; }
			else if (j.held) { tahan = { body: teks, held: j.held }; bukaTahan = true; }
			else galat = j.message ?? 'Pesan belum terkirim.';
		} catch { galat = 'Pesan belum terkirim. Periksa koneksimu.'; }
		sibuk = false;
	}
	/** Kecilkan foto di HP dulu supaya hemat kuota. Server tetap merapikan dan membuang data lokasi. */
	async function kecilkan(f: File): Promise<Blob> {
		try {
			const b = await createImageBitmap(f, { imageOrientation: 'from-image' }), k = Math.min(1, 1280 / Math.max(b.width, b.height)), c = document.createElement('canvas');
			c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height);
			return await new Promise((ok, no) => c.toBlob((x) => (x ? ok(x) : no()), 'image/jpeg', 0.82));
		} catch { return f; }
	}
	async function foto(e: Event) {
		const f = (e.currentTarget as HTMLInputElement).files?.[0];
		if (!f) return;
		sibuk = true; galat = '';
		try {
			const fd = new FormData(); fd.append('foto', await kecilkan(f), 'foto.jpg');
			const r = await fetch(api('foto'), { method: 'POST', body: fd }), j = await r.json();
			if (j.ok) tambah([j.pesan]); else galat = j.message ?? 'Foto belum terkirim.';
		} catch { galat = 'Foto belum terkirim. Periksa koneksimu.'; }
		sibuk = false; berkas.value = '';
	}
	const gantiHari = (i: number) => i === 0 || wibDate(pesan[i].at) !== wibDate(pesan[i - 1].at);
	const kabar = (quick: string) => kirim({ quick });
	const sudahSampai = $derived(data.sampai || pesan.some((p) => p.kind === 'quick' && p.userId === aku && p.body.startsWith('Aku sudah sampai')));
</script>
<svelte:head><title>Chat · {data.kafe}</title></svelte:head>

<div class="ruang">
	<header>
		<a class="ikon" href="/chat" aria-label="Kembali ke daftar chat"><Icon n="kembali" /></a>
		<a class="mulur" href="/a/{data.code}" style="text-decoration:none;line-height:1.3"><h1>{data.kafe}</h1><span class="mini redup" style="font-weight:600">{hariRelatif(data.startsAt)}, {rentang(data.startsAt, data.endsAt)} · {data.anggota.length} orang</span></a>
		<button class="ikon" aria-label="Peserta dan laporan" onclick={() => (siapa = true)}><Icon n="awas" /></button>
	</header>
	<p class="pita">{data.buka ? `Chat ini untuk berkabar. Ditutup ${data.jamTutup} jam setelah ajakan selesai, foto dihapus setelah ${data.hariFoto} hari.` : 'Chat ini sudah ditutup.'}</p>
	<div class="isi" bind:this={kotak} role="log" aria-label="Pesan">
		{#each pesan as p, i (p.id)}
			{#if gantiHari(i)}<span class="sistem">{hariRelatif(p.at)}</span>{/if}
			{#if p.kind === 'system'}<span class="sistem">{p.body}</span>
			{:else}
				{const o = $derived(p.userId ? data.orang[p.userId] : null)}{const sendiri = $derived(p.userId === aku)}
				<div class={['pesanan', { sendiri }]}>
					{#if !sendiri && o}<Avatar u={o} s={30} />{/if}
					<div class="kol">
						{#if !sendiri && o && (i === 0 || pesan[i - 1].userId !== p.userId || pesan[i - 1].kind === 'system')}<span class="mini redup" style="font-weight:700">{o.nama}{p.userId === data.hostId ? ' · host' : ''}</span>{/if}
						<div class={['gelembung', { foto: p.kind === 'photo' }]}>
							{#if p.photo}<button class="f" onclick={() => { besar = p.photo; bukaFoto = true; }} aria-label="Perbesar foto dari {sendiri ? 'kamu' : o?.nama}"><img src={p.photo} alt="Foto dari {sendiri ? 'kamu' : o?.nama}" loading="lazy" onload={() => { if (i > pesan.length - 3) keBawah(); }} /></button>{:else if p.photoGone}<i class="hilang">Foto sudah dihapus otomatis</i>{/if}
							{#if p.body}<p>{p.body}</p>{/if}
						</div>
						<time class="mini redup">{jam(p.at)}</time>
					</div>
				</div>
			{/if}
		{:else}<div class="putus" style="margin:auto;text-align:center"><p>Belum ada pesan. Sapa duluan, atau kabari kalau kamu sudah di jalan.</p></div>{/each}
	</div>
	{#if data.buka}
		<div class="tulis">
			{#if galat}<p class="salah" role="alert">{galat}</p>{/if}
			<div class="cepat">
				<button class={['chip', { kuning: !sudahSampai }]} disabled={sibuk || sudahSampai} onclick={() => kabar('sampai')}>{sudahSampai ? 'Kamu sudah sampai' : 'Sudah sampai'}</button>
				<button class="chip" disabled={sibuk} onclick={() => kabar('telat')}>Telat 10 menit</button>
				<button class="chip" onclick={() => { acak = Math.floor(Math.random() * TOPIK.length); topik = true; }}><Icon n="topik" s={16} />Topik</button>
			</div>
			<form class="baris" onsubmit={(e) => { e.preventDefault(); if (teks.trim()) kirim({ body: teks }, true); }}>
				<input type="file" accept="image/*" bind:this={berkas} onchange={foto} hidden />
				<button type="button" class="ikon b48" aria-label="Kirim foto" disabled={sibuk} onclick={() => berkas.click()}><Icon n="kamera" s={22} /></button>
				<input class="polos mulur" style="background:var(--latar)" placeholder="Tulis kabar…" aria-label="Tulis pesan" bind:value={teks} maxlength="1000" autocomplete="off" enterkeyhint="send" />
				<button class="ikon b48 gelap" aria-label="Kirim pesan" disabled={sibuk || !teks.trim()}><Icon n="kirim" /></button>
			</form>
		</div>
	{:else}<div class="tulis"><a class="btn utama penuh" href="/a/{data.code}">Lihat ajakan</a></div>{/if}
</div>

<Lembar bind:buka={bukaTahan} judul="Yakin kirim ini?">
	{#if tahan}
		<p>Pesanmu sepertinya berisi <b>{tahan.held.map((h) => ALASAN_LABEL[h].replace(/^./, (x) => x.toLowerCase())).join(' dan ')}</b>. Demi keamanan, sebaiknya tetap ngobrol di sini.</p>
		<p class="putus kecil">{tahan.body}</p>
		<button class="btn utama" onclick={() => (bukaTahan = false)}>Ubah pesan</button><button class="btn" disabled={sibuk} onclick={() => kirim({ body: tahan!.body, force: true }, true)}>Tetap kirim</button>
	{/if}
</Lembar>
<Lembar bind:buka={topik} judul="Bingung mau ngobrol apa?">
	<p class="kotak" style="font-size:18px;font-weight:700">{TOPIK[acak]}</p>
	<div class="baris"><button class="btn mulur" onclick={() => (acak = (acak + 1) % TOPIK.length)}>Yang lain</button><button class="btn utama mulur" onclick={() => { teks = TOPIK[acak]; topik = false; }}>Pakai ini</button></div>
</Lembar>
<Lembar bind:buka={siapa} judul="Peserta">
	{#each lain as o (o.id)}<div class="baris"><Avatar u={o} /><a class="mulur" href="/u/{o.id}"><b>{o.nama}, {o.umur}</b></a><button class="btn kecil bahaya" onclick={() => { siapa = false; lapor = o; bukaLapor = true; }}>Laporkan</button></div>{:else}<p>Belum ada yang lain di sini.</p>{/each}
	<a class="teks" href="/legal/tips-aman">Tips aman</a>
</Lembar>
<Lembar bind:buka={bukaFoto} judul="Foto">{#if besar}<img src={besar} alt="Foto chat ukuran penuh" style="width:100%;border-radius:12px" />{/if}</Lembar>
{#if lapor}<Lapor bind:buka={bukaLapor} orang={lapor} kode={data.code} />{/if}

<style>
	.ruang { height: 100dvh; display: flex; flex-direction: column; width: 100%; max-width: 760px; margin: 0 auto; background: var(--latar); }
	header { display: flex; align-items: center; gap: 12px; padding: calc(12px + env(safe-area-inset-top)) 16px 12px; background: var(--putih); border-bottom: var(--b); } h1 { font-size: 16.5px; }
	.pita { padding: 8px 16px; background: var(--kuning); border-bottom: var(--b); font-size: 12.5px; line-height: 1.4; font-weight: 700; }
	.isi { flex: 1; min-height: 0; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 10px; overscroll-behavior: contain; }
	.sistem { align-self: center; padding: 4px 12px; background: #e1e6dd; border-radius: 12px; font-size: 12.5px; font-weight: 700; text-align: center; }
	.pesanan { display: flex; gap: 8px; align-items: flex-end; max-width: min(82%, 480px); } .sendiri { align-self: flex-end; } .kol { display: flex; flex-direction: column; gap: 3px; min-width: 0; } .sendiri .kol { align-items: flex-end; }
	.gelembung { padding: 10px 13px; background: var(--putih); border: var(--b); border-radius: 16px 16px 16px 4px; overflow-wrap: anywhere; } .gelembung p { white-space: pre-wrap; } .sendiri .gelembung { background: var(--hijau); color: #fff; border-radius: 16px 16px 4px 16px; }
	.gelembung.foto { padding: 0; overflow: hidden; } .foto p { padding: 8px 12px; } .f { border: 0; padding: 0; background: none; display: block; } .f img { display: block; max-width: 100%; width: 240px; max-height: 320px; object-fit: cover; } .hilang { display: block; padding: 10px 13px; }
	time { font-size: 11.5px; } .tulis { background: var(--putih); border-top: var(--b); padding: 10px 16px calc(12px + env(safe-area-inset-bottom)); display: flex; flex-direction: column; gap: 10px; }
	.cepat { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; } .chip.kuning { background: var(--kuning); } .chip:disabled { opacity: 0.6; } .b48 { width: 48px; height: 48px; } .gelap { background: var(--tinta); color: var(--kuning); } .gelap:disabled { opacity: 0.5; }
	@media (min-width: 900px) { .ruang { height: calc(100dvh - var(--head)); border-inline: var(--b); } }
</style>
