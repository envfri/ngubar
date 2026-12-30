<script lang="ts">
	import Icon from '#lib/ui/Icon.svelte';
	let { data } = $props();
	let tersalin = $state(false), info = $state('');
	const kartu = $derived(`/a/${data.code}/kartu`);
	async function salin() { try { await navigator.clipboard.writeText(data.link); tersalin = true; setTimeout(() => (tersalin = false), 2500); } catch { info = 'Tidak bisa menyalin otomatis. Tekan lama tautannya.'; } }
	async function bagi(gambar: boolean) {
		info = '';
		try {
			if (gambar) {
				const b = await (await fetch(kartu)).blob(), file = new File([b], `ngubar-${data.code}.png`, { type: 'image/png' });
				if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file], text: `${data.teks}\n${data.link}` });
				info = 'Unduh kartunya, lalu unggah ke Story.'; return;
			}
			if (navigator.share) await navigator.share({ title: 'Ngopi bareng', text: data.teks, url: data.link }); else await salin();
		} catch (e) { if ((e as Error).name !== 'AbortError') info = 'Belum bisa membagikan. Coba salin tautannya.'; }
	}
</script>
<svelte:head><title>Bagikan ajakan</title></svelte:head>
<div class="latar"><main>
	<div class="baris"><a class="ikon" href="/a/{data.code}" aria-label="Tutup"><Icon n="tutup" /></a><div><h1>{data.baru ? 'Ajakanmu sudah terbit' : 'Bagikan ajakan'}</h1><p class="kecil" style="font-weight:600">Kirim kartunya ke teman atau medsos.</p></div></div>
	<img class="k" src={kartu} alt="Kartu ajakan ngopi di {data.kafe}" width="1080" height="1350" />
	<div class="panel">
		<div class="g4">
			<a class="t" href="https://wa.me/?text={encodeURIComponent(`${data.teks}\n${data.link}`)}" target="_blank" rel="noopener"><Icon n="chat" />WhatsApp</a>
			<button class="t" onclick={() => bagi(true)}><Icon n="kamera" />Story</button>
			<a class="t" href={kartu} download="ngubar-{data.code}.png"><Icon n="unduh" />Unduh</a>
			<button class="t" onclick={() => bagi(false)}><Icon n="bagi" />Lainnya</button>
		</div>
		<button class="btn utama penuh" onclick={salin}><Icon n="tautan" />{tersalin ? 'Tautan tersalin' : 'Salin tautan'}</button>
		<p class="mini redup" style="text-align:center">{data.link}</p>
		{#if info}<p class="pesan awas" role="status">{info}</p>{/if}
		<a class="teks" style="align-self:center" href="/a/{data.code}">Lihat ajakan</a>
	</div>
</main></div>
<style>
	.latar { flex: 1; background: var(--hijau); } main { max-width: 480px; margin: 0 auto; padding: calc(16px + env(safe-area-inset-top)) 16px 24px; display: flex; flex-direction: column; gap: 14px; } h1, h1 + p { color: #fff; } h1 { font-size: 20px; } .ikon { color: var(--tinta); }
	.k { width: min(100%, 380px); height: auto; margin: 0 auto; border-radius: 16px; } .panel { background: var(--latar); border: var(--b); border-radius: 22px; padding: 16px; display: flex; flex-direction: column; gap: 12px; }
	.g4 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; } .t { min-height: 64px; padding: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; background: var(--putih); border: var(--b); border-radius: var(--r); font-size: 12px; font-weight: 800; text-decoration: none; }
</style>
