<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import { bacaFoto, gambar, GAYA, LEBAR, siapkanHuruf, tempatFoto, UKURAN, ukur, type Gaya, type Ukuran } from '#lib/ui/bingkai.ts';
	import { tanggalStempel, tanpaCabang } from '#lib/shared/stempel.ts';
	import { hariLengkap } from '#lib/shared/time.ts';
	let { data } = $props();
	let kanvas: HTMLCanvasElement | undefined = $state(), pilih: HTMLInputElement | undefined = $state();
	let foto = $state.raw<HTMLCanvasElement | null>(null), gaya = $state<Gaya>('kartu'), ukuran = $state<Ukuran>('story'), tulisan = $state(untrack(() => data.tulisan)), kafe = $state(true), izin = $state(false);
	let x = $state(0), y = $state(0), z = $state(1), siap = $state(false), sibuk = $state(false), info = $state(''), salah = $state(''), bisaBagi = $state(false);
	const isi = $derived({ tulisan: tulisan.trim() || data.tulisan, kafe: kafe ? data.kafe : '', area: kafe ? data.area : '', tanggal: hariLengkap(data.mulai), singkat: tanggalStempel(data.mulai), situs: data.situs.nama, alamat: data.alamat });
	const teks = $derived(`${isi.tulisan}${kafe ? ` di ${tanpaCabang(data.kafe)}` : ''}.${data.tagar ? ` ${data.tagar}` : ''}`);
	onMount(() => {
		siapkanHuruf().catch(() => {}).then(() => (siap = true));
		try { bisaBagi = !!navigator.canShare?.({ files: [new File([''], 'a.jpg', { type: 'image/jpeg' })] }); } catch { bisaBagi = false; }
	});
	$effect(() => { const c = kanvas?.getContext('2d'); if (c && siap) gambar(c, foto, gaya, ukuran, isi, { x, y, z }); });

	async function ambil(e: Event & { currentTarget: HTMLInputElement }) {
		const f = e.currentTarget.files?.[0]; e.currentTarget.value = '';
		if (!f) return;
		salah = info = ''; sibuk = true;
		try { foto = await bacaFoto(f); x = y = 0; z = 1; izin = false; } catch { salah = 'Foto ini tidak bisa dibuka di browsermu. Coba foto JPG atau PNG, atau tangkapan layarnya.'; }
		sibuk = false;
	}
	const batas = (n: number) => Math.min(1, Math.max(-1, n));
	const jari = new Map<number, { x: number; y: number }>();
	const jarak = () => { const [a, b] = [...jari.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
	function geser(e: PointerEvent) {
		const p = jari.get(e.pointerId);
		if (!p || !foto || !kanvas) return;
		const lama = jari.size === 2 ? jarak() : 0, k = LEBAR / kanvas.clientWidth, m = ukur(foto, tempatFoto(gaya, ukuran), z), dx = (e.clientX - p.x) * k, dy = (e.clientY - p.y) * k;
		jari.set(e.pointerId, { x: e.clientX, y: e.clientY });
		if (jari.size === 2) z = Math.min(4, Math.max(1, (z * jarak()) / (lama || 1)));
		else if (jari.size === 1) { if (m.mx > 0.5) x = batas(x + dx / m.mx); if (m.my > 0.5) y = batas(y + dy / m.my); }
	}
	const berkas = () => new Promise<File>((ok, no) => kanvas!.toBlob((b) => (b ? ok(new File([b], `ngubar-${data.code}-${ukuran}.jpg`, { type: 'image/jpeg' })) : no(new Error('kosong'))), 'image/jpeg', 0.92));
	async function jalankan(f: () => Promise<void>) {
		salah = info = '';
		if (!izin) { salah = 'Centang dulu persetujuan semua orang di foto.'; return; }
		sibuk = true;
		try { await f(); } catch (e) { if ((e as Error).name !== 'AbortError') salah = 'Belum berhasil. Coba simpan fotonya, lalu unggah dari galeri.'; }
		sibuk = false;
	}
	const bagi = () => jalankan(async () => navigator.share({ files: [await berkas()], text: teks }));
	const simpan = () => jalankan(async () => {
		const a = document.createElement('a'), u = URL.createObjectURL(await berkas()); a.href = u; a.download = `ngubar-${data.code}-${ukuran}.jpg`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 10000);
		info = 'Foto tersimpan. Tinggal unggah dari galeri atau folder unduhan.';
	});
	async function salin() { try { await navigator.clipboard.writeText(teks); info = 'Caption tersalin.'; } catch { salah = 'Caption belum bisa disalin.'; } }
</script>
<svelte:head><title>Foto berbingkai · {data.situs.nama}</title></svelte:head>
<main class="halaman lebar">
	<div class="kepala"><a class="ikon" href="/a/{data.code}" aria-label="Kembali ke ajakan"><Icon n="kembali" /></a><h1>Bagikan fotomu</h1></div>
	<div class="dua">
		<div class="pratinjau">
			<!-- svelte-ignore a11y_no_interactive_element_to_noninteractive_role -->
			<canvas bind:this={kanvas} width={LEBAR} height={UKURAN[ukuran].h} style:aspect-ratio="{LEBAR} / {UKURAN[ukuran].h}" class={{ ada: foto }} role="img" aria-label="Pratinjau foto dengan bingkai {GAYA[gaya]}, ukuran {UKURAN[ukuran].label}"
				onpointerdown={(e) => { if (foto) { kanvas?.setPointerCapture(e.pointerId); jari.set(e.pointerId, { x: e.clientX, y: e.clientY }); } }} onpointermove={geser} onpointerup={(e) => jari.delete(e.pointerId)} onpointercancel={(e) => jari.delete(e.pointerId)}></canvas>
			{#if foto}<p class="mini redup">Geser foto untuk mengatur posisinya, cubit untuk memperbesar.</p>{/if}
		</div>
		<div class="tumpuk">
			<input bind:this={pilih} type="file" accept="image/*" onchange={ambil} hidden aria-label="Pilih foto" />
			<button class={['btn', { utama: !foto }]} onclick={() => pilih?.click()} disabled={sibuk}><Icon n="kamera" />{foto ? 'Ganti foto' : 'Pilih atau ambil foto'}</button>
			<p class="mini redup">Foto diolah di perangkatmu dan tidak dikirim ke server {data.situs.nama}.</p>
			{#if salah && !foto}<p class="pesan salah" role="alert">{salah}</p>{/if}
			<div role="group" aria-label="Gaya bingkai" class="baris bungkus" style="gap:8px">{#each Object.entries(GAYA) as [k, l] (k)}<button class="chip" aria-pressed={gaya === k} onclick={() => (gaya = k as Gaya)}>{l}</button>{/each}</div>
			<div role="group" aria-label="Ukuran" class="baris bungkus" style="gap:8px">{#each Object.entries(UKURAN) as [k, u] (k)}<button class="chip" aria-pressed={ukuran === k} onclick={() => (ukuran = k as Ukuran)}>{u.label}</button>{/each}</div>
			<label class="isian">Tulisan<input bind:value={tulisan} maxlength="30" placeholder={data.tulisan} /></label>
			<label class="baris"><input type="checkbox" bind:checked={kafe} /><span>Tampilkan nama kafe</span></label>
			{#if foto}
				<details><summary>Atur posisi foto</summary><div class="tumpuk" style="padding-top:12px"><label class="geseran">Perbesar<input type="range" min="1" max="4" step="0.01" bind:value={z} /></label><label class="geseran">Kiri–kanan<input type="range" min="-1" max="1" step="0.01" bind:value={x} /></label><label class="geseran">Atas–bawah<input type="range" min="-1" max="1" step="0.01" bind:value={y} /></label></div></details>
				<label class="kotak baris" style="align-items:flex-start"><input type="checkbox" bind:checked={izin} /><span class="kecil"><b>Semua orang di foto setuju fotonya dibagikan.</b><br />Kalau ragu, tanya dulu di chat.</span></label>
				{#if salah}<p class="pesan salah" role="alert">{salah}</p>{/if}{#if info}<p class="pesan oke" role="status">{info}</p>{/if}
				{#if bisaBagi}<button class="btn utama" onclick={bagi} disabled={sibuk}><Icon n="bagi" />Bagikan ke sosmed</button>{/if}
				<div class="baris"><button class={['btn', 'mulur', { utama: !bisaBagi }]} onclick={simpan} disabled={sibuk}><Icon n="unduh" />Simpan foto</button><button class="btn mulur" onclick={salin}>Salin caption</button></div>
			{/if}
		</div>
	</div>
</main>
<style>
	.pratinjau { display: flex; flex-direction: column; align-items: center; gap: 8px; } canvas { display: block; max-width: 100%; height: min(56dvh, 560px); border: var(--b); border-radius: 18px; box-shadow: var(--bayang); } canvas.ada { touch-action: none; cursor: grab; } canvas.ada:active { cursor: grabbing; }
	.geseran { display: grid; grid-template-columns: 96px 1fr; align-items: center; gap: 12px; font-size: 14px; font-weight: 700; } .geseran input { width: 100%; min-height: 32px; accent-color: var(--hijau); } summary { cursor: pointer; font-weight: 700; min-height: 32px; }
	.dua { display: flex; flex-direction: column; gap: 18px; }
	@media (min-width: 900px) { .dua { display: grid; grid-template-columns: minmax(0, 1fr) 380px; gap: 36px; align-items: start; } canvas { height: min(74dvh, 720px); } }
</style>
