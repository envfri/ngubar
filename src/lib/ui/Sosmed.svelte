<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from './Icon.svelte';
	type U = 'story' | 'post';
	/**
	 * Tombol berbagi gambar ke sosmed dalam dua ukuran.
	 * - buat: menyiapkan gambarnya. Harus cepat, karena browser hanya mengizinkan menu berbagi sesaat setelah ketukan.
	 * - salin: teks yang ikut disalin, karena banyak aplikasi mengabaikan teks yang dikirim bersama gambar.
	 * - cek: alasan belum boleh membagikan, atau kosong.
	 * - link: bila ada, tampilkan tombol yang langsung membawa tautan ke tiap sosmed.
	 */
	let { buat, salin, cek = () => '', link = '', teks = '' }: { buat: (u: U) => Promise<File>; salin: (u: U) => string; cek?: () => string; link?: string; teks?: string } = $props();
	let bisa = $state(false), sibuk = $state<U | null>(null), info = $state(''), salah = $state('');
	onMount(() => { try { bisa = !!navigator.canShare?.({ files: [new File(['x'], 'a.jpg', { type: 'image/jpeg' })] }); } catch { bisa = false; } });
	const taruh = async (s: string) => { try { await navigator.clipboard.writeText(s); return true; } catch { return false; } };
	function unduh(f: File) { const a = document.createElement('a'), u = URL.createObjectURL(f); a.href = u; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 10000); }
	async function kirim(u: U, simpan = false) {
		info = ''; salah = cek();
		if (salah) return;
		sibuk = u;
		try {
			// Disalin lebih dulu: setelah menu berbagi terbuka, halaman tidak lagi boleh menyalin.
			const tersalin = taruh(salin(u)), f = await buat(u);
			if (bisa && !simpan) { info = (await tersalin) ? 'Teksnya sudah tersalin, tinggal ditempel.' : ''; await navigator.share({ files: [f] }); }
			else { unduh(f); info = `Gambar tersimpan${(await tersalin) ? ' dan teksnya tersalin' : ''}. Tinggal unggah ke sosmedmu.`; }
		} catch (e) {
			const n = (e as Error).name;
			if (n === 'NotAllowedError') info = 'Gambarnya sudah siap. Ketuk sekali lagi.'; else if (n !== 'AbortError') salah = 'Belum berhasil. Coba tombol Simpan, lalu unggah dari galeri.';
		}
		sibuk = null;
	}
	const e = encodeURIComponent;
	const tujuan = $derived(link ? [
		['WhatsApp', `https://wa.me/?text=${e(`${teks}\n${link}`)}`], ['Facebook', `https://www.facebook.com/sharer/sharer.php?u=${e(link)}`], ['X', `https://x.com/intent/post?text=${e(teks)}&url=${e(link)}`],
		['Threads', `https://www.threads.net/intent/post?text=${e(`${teks}\n${link}`)}`], ['Telegram', `https://t.me/share/url?url=${e(link)}&text=${e(teks)}`]
	] : bisa ? [] : [['Instagram', 'https://www.instagram.com/'], ['Facebook', 'https://www.facebook.com/'], ['TikTok', 'https://www.tiktok.com/upload'], ['X', `https://x.com/intent/post?text=${e(teks)}`]]);
	// Di komputer: simpan gambarnya dulu, lalu buka situsnya di tab baru.
	const buka = (ev: MouseEvent) => { if (link) return; if (cek()) ev.preventDefault(); kirim('post', true); };
</script>
<section class="tumpuk" style="gap:10px" aria-label="Bagikan ke sosmed">
	<div class="dua">
		<button class="btn utama" onclick={() => kirim('story')} disabled={!!sibuk}><i class="s"></i><span>{sibuk === 'story' ? 'Menyiapkan…' : 'Story'}<small>Layar penuh</small></span></button>
		<button class="btn utama" onclick={() => kirim('post')} disabled={!!sibuk}><i></i><span>{sibuk === 'post' ? 'Menyiapkan…' : 'Post'}<small>Untuk feed</small></span></button>
	</div>
	{#if salah}<p class="pesan salah" role="alert">{salah}</p>{/if}{#if info}<p class="pesan oke" role="status">{info}</p>{/if}
	{#if bisa}<p class="mini redup">Pilih Instagram, WhatsApp, TikTok, atau aplikasi lain di menu yang muncul.</p>
		<div class="baris"><button class="btn kecil mulur" onclick={() => kirim('story', true)}><Icon n="unduh" s={16} />Simpan Story</button><button class="btn kecil mulur" onclick={() => kirim('post', true)}><Icon n="unduh" s={16} />Simpan Post</button></div>{/if}
	{#if tujuan.length}<p class="mini" style="font-weight:700">{link ? 'Kirim tautannya langsung ke' : 'Simpan gambar, lalu buka'}</p><div class="baris bungkus" style="gap:8px">{#each tujuan as [n, u] (n)}<a class="chip" href={u} target="_blank" rel="noopener" onclick={buka}>{n}</a>{/each}</div>{/if}
</section>
<style>
	.dua { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; } .dua .btn { min-height: 68px; justify-content: center; gap: 12px; padding: 8px 10px; } .dua span { text-align: left; line-height: 1.25; } small { display: block; font-size: 12px; font-weight: 700; }
	i { width: 24px; height: 30px; border: 2.5px solid currentColor; border-radius: 5px; background: #fff; flex: none; } i.s { width: 21px; height: 37px; }
</style>
