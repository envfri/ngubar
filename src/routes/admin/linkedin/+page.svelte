<script lang="ts">
	import { enhance } from '$app/forms';
	import { inisial } from '#lib/shared/names.ts';
	import { lalu } from '#lib/shared/time.ts';
	let { data, form } = $props();
	let tolak = $state<string | null>(null);
	const ALASAN = ['Nama di LinkedIn berbeda dengan nama di sini', 'Profil LinkedIn tidak ditemukan', 'Foto di LinkedIn sepertinya bukan orang yang sama', 'Profil LinkedIn masih kosong'];
</script>
<svelte:head><title>Cek LinkedIn · Admin</title></svelte:head>
<div><h1>Cek LinkedIn</h1><p class="redup">Buka profilnya, lalu samakan nama dan fotonya. Pengguna tetap bisa beraktivitas selama menunggu.</p></div>
<div class="baris bungkus">{#each [['tunggu', 'Menunggu'], ['disetujui', 'Disetujui'], ['ditolak', 'Ditolak']] as [k, l] (k)}<a class="chip" href="?s={k}" aria-current={data.s === k ? 'page' : undefined}>{k === 'tunggu' && data.antrean.linkedin ? `${l} (${data.antrean.linkedin})` : l}</a>{/each}</div>
{#if form?.ok}<p class="pesan oke" role="status">{form.ok}</p>{/if}{#if form?.message}<p class="pesan salah" role="alert">{form.message}</p>{/if}
<div class="kisi">{#each data.rows as r (r.id)}<section class="kotak tumpuk">
	<div class="baris" style="align-items:flex-start;gap:14px">{#if r.foto}<img src={r.foto} alt="Foto profil {r.nama}" width="84" height="84" />{:else}<span class="kosong">{inisial(r.nama)}</span>{/if}
		<div class="mulur"><h2><a href="/admin/pengguna/{r.id}">{r.nama}</a>, {r.umur}</h2><p class="kecil redup">{r.google ? `Nama di Google: ${r.google}` : 'Akun lokal, tanpa Google'}</p><p class="kecil"><b>{r.linkedin}</b></p>
			<p class="baris bungkus" style="gap:6px;margin-top:4px">{#if !r.mirip}<span class="tanda kuning">Username tidak mirip nama</span>{/if}{#if r.tolak}<span class="tanda merah">Pernah ditolak {r.tolak}x</span>{/if}<span class="tanda">{lalu(r.at)}</span></p></div></div>
	{#if r.alasan}<p class="pesan awas kecil">{r.alasan}</p>{/if}
	<a class="btn" href={r.url} target="_blank" rel="noopener noreferrer">Buka LinkedIn</a>
	{#if data.s !== 'ditolak'}<form method="POST" action="?/putuskan" class="tumpuk" style="gap:10px" {@attach enhance(() => async ({ update }) => { tolak = null; await update(); })}>
		<input type="hidden" name="id" value={r.id} /><input type="hidden" name="linkedin" value={r.linkedin} /><input type="hidden" name="nama" value={r.nama} />
		{#if tolak === r.id}<label class="isian">Alasan, dibaca orangnya<select name="alasan">{#each ALASAN as a (a)}<option>{a}</option>{/each}</select></label><input class="polos" name="lain" maxlength="200" placeholder="Atau tulis alasan lain" aria-label="Alasan lain" />
			<div class="baris"><button type="button" class="btn mulur" onclick={() => (tolak = null)}>Batal</button><button class="btn bahaya mulur" name="ok" value="0">Tolak, minta kirim ulang</button></div>
		{:else}<div class="baris"><button type="button" class="btn mulur" onclick={() => (tolak = r.id)}>Tolak</button>{#if data.s === 'tunggu'}<button class="btn hijau mulur" name="ok" value="1">Setujui</button>{/if}</div>{/if}
	</form>{/if}
</section>{:else}<p class="putus">{data.s === 'tunggu' ? 'Tidak ada yang menunggu dicek.' : 'Belum ada.'}</p>{/each}</div>
<style>img, .kosong { width: 84px; height: 84px; flex: none; object-fit: cover; border: var(--b); border-radius: 16px; } .kosong { display: grid; place-items: center; background: var(--abu); font-weight: 800; font-size: 24px; }</style>
