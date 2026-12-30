<script lang="ts">
	import { enhance } from '$app/forms';
	import { inisial } from '#lib/shared/names.ts';
	import { lalu } from '#lib/shared/time.ts';
	let { data, form } = $props();
	let tolak = $state<string | null>(null);
	let panel = $state<HTMLElement>(), terbuka = $state<string | null>(null);
	/** LinkedIn melarang halamannya ditampilkan di dalam situs lain, jadi dibuka sebagai jendela yang pas menutupi panel kanan. Jendela yang sama dipakai untuk orang berikutnya. */
	function buka(e: MouseEvent, r: { id: string; url: string }) {
		terbuka = r.id;
		const k = panel?.getBoundingClientRect();
		if (!k?.width) return; // layar sempit: buka tab biasa
		const x = Math.round(window.screenX + k.left), y = Math.round(window.screenY + (window.outerHeight - window.innerHeight) + Math.max(0, k.top)), h = Math.round(Math.min(k.height, window.innerHeight - Math.max(0, k.top) - 12));
		const w = window.open(r.url, 'linkedin-cek', `popup,left=${x},top=${y},width=${Math.round(k.width)},height=${h}`);
		if (w) { e.preventDefault(); w.focus(); }
	}
	const ALASAN = ['Nama di LinkedIn berbeda dengan nama di sini', 'Profil LinkedIn tidak ditemukan', 'Foto di LinkedIn sepertinya bukan orang yang sama', 'Profil LinkedIn masih kosong'];
</script>
<svelte:head><title>Cek LinkedIn · Admin</title></svelte:head>
<div><h1>Cek LinkedIn</h1><p class="redup">Buka profilnya, lalu samakan nama dan fotonya. Pengguna tetap bisa beraktivitas selama menunggu. Setelah disetujui, nama dan LinkedIn-nya terkunci.</p></div>
<div class="baris bungkus">{#each [['tunggu', 'Menunggu'], ['disetujui', 'Disetujui'], ['ditolak', 'Ditolak']] as [k, l] (k)}<a class="chip" href="?s={k}" aria-current={data.s === k ? 'page' : undefined}>{k === 'tunggu' && data.antrean.linkedin ? `${l} (${data.antrean.linkedin})` : l}</a>{/each}</div>
{#if form?.ok}<p class="pesan oke" role="status">{form.ok}</p>{/if}{#if form?.message}<p class="pesan salah" role="alert">{form.message}</p>{/if}
<div class={{ dampingan: data.s === 'tunggu' && data.rows.length > 0 }}><div class={data.s === 'tunggu' && data.rows.length ? 'antre' : 'kisi'}>{#each data.rows as r (r.id)}<section class={['kotak tumpuk', { dilihat: terbuka === r.id }]}>
	<div class="baris" style="align-items:flex-start;gap:14px">{#if r.foto}<img src={r.foto} alt="Foto profil {r.nama}" width="132" height="132" />{:else}<span class="kosong">{inisial(r.nama)}</span>{/if}
		<div class="mulur"><h2><a href="/admin/pengguna/{r.id}">{r.nama}</a>, {r.umur}</h2><p class="kecil redup">{r.google ? `Nama di Google: ${r.google}` : 'Akun lokal, tanpa Google'}</p><p class="kecil"><b>{r.linkedin}</b></p>
			<p class="baris bungkus" style="gap:6px;margin-top:4px">{#if !r.mirip}<span class="tanda kuning">Username tidak mirip nama</span>{/if}{#if r.tolak}<span class="tanda merah">Pernah ditolak {r.tolak}x</span>{/if}<span class="tanda">{lalu(r.at)}</span></p></div></div>
	{#if r.alasan}<p class="pesan awas kecil">{r.alasan}</p>{/if}
	<a class={['btn', { utama: terbuka !== r.id }]} href={r.url} target="_blank" rel="noopener noreferrer" onclick={(e) => buka(e, r)}>{terbuka === r.id ? 'Buka lagi' : 'Buka LinkedIn'}</a>
	{#if data.s !== 'ditolak'}<form method="POST" action="?/putuskan" class="tumpuk" style="gap:10px" {@attach enhance(() => async ({ update }) => { tolak = null; await update(); })}>
		<input type="hidden" name="id" value={r.id} /><input type="hidden" name="linkedin" value={r.linkedin} /><input type="hidden" name="nama" value={r.nama} />
		{#if tolak === r.id}<label class="isian">Alasan, dibaca orangnya<select name="alasan">{#each ALASAN as a (a)}<option>{a}</option>{/each}</select></label><input class="polos" name="lain" maxlength="200" placeholder="Atau tulis alasan lain" aria-label="Alasan lain" />
			<div class="baris"><button type="button" class="btn mulur" onclick={() => (tolak = null)}>Batal</button><button class="btn bahaya mulur" name="ok" value="0">Tolak, minta kirim ulang</button></div>
		{:else}<div class="baris"><button type="button" class="btn mulur" onclick={() => (tolak = r.id)}>Tolak</button>{#if data.s === 'tunggu'}<button class="btn hijau mulur" name="ok" value="1">Setujui</button>{/if}</div>{/if}
	</form>{/if}
</section>{:else}<p class="putus">{data.s === 'tunggu' ? 'Tidak ada yang menunggu dicek.' : 'Belum ada.'}</p>{/each}</div>
	{#if data.s === 'tunggu' && data.rows.length}<aside bind:this={panel} aria-label="Tempat jendela LinkedIn"><b>Profil LinkedIn muncul di sini</b><p>Tekan <b>Buka LinkedIn</b> di kartu sebelah kiri, lalu samakan nama dan fotonya.</p><p class="mini">Pastikan kamu sudah masuk ke LinkedIn di browser ini. Kalau jendelanya tidak muncul, izinkan pop-up untuk situs ini.</p></aside>{/if}</div>
<style>
	.antre { display: flex; flex-direction: column; gap: 16px; } .dilihat { box-shadow: var(--bayang); background: #fffaf0; } aside { display: none; }
	@media (min-width: 1180px) { .dampingan { display: grid; grid-template-columns: minmax(380px, 460px) minmax(0, 1fr); gap: 20px; align-items: start; } .dampingan aside { position: sticky; top: 16px; height: calc(100dvh - 32px); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; padding: 24px; text-align: center; border: 2px dashed #8a968e; border-radius: 16px; color: var(--redup); } aside p { max-width: 380px; } }
	img, .kosong { width: 132px; height: 132px; flex: none; object-fit: cover; border: var(--b); border-radius: 16px; } .kosong { display: grid; place-items: center; background: var(--abu); font-weight: 800; font-size: 24px; }</style>
