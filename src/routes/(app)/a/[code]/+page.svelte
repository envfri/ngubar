<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import Avatar from '#lib/ui/Avatar.svelte';
	import FotoKafe from '#lib/ui/FotoKafe.svelte';
	import IsiLinkedin from '#lib/ui/IsiLinkedin.svelte';
	import Gender from '#lib/ui/Gender.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import Lapor from '#lib/ui/Lapor.svelte';
	import Lembar from '#lib/ui/Lembar.svelte';
	import Peta from '#lib/ui/Peta.svelte';
	import Seo from '#lib/ui/Seo.svelte';
	import Trust from '#lib/ui/Trust.svelte';
	import { AUDIENCE, TAGS, type Tag, alamatRingkas } from '#lib/shared/rules.ts';
	import { hariLengkap, hariRelatif, jam, rentang } from '#lib/shared/time.ts';
	let { data, form } = $props();
	const a = $derived(data.a), url = $derived(`${data.origin}/a/${a.code}`);
	let lapor = $state(false), batal = $state(false), siap = $state(false), tersalin = $state(false);
	const lewat = $derived(new Date(a.endsAt) < new Date()), mulai = $derived(new Date(a.startsAt) < new Date());
	const z = $derived(a.place.tz);
	const buka = $derived(a.status === 'open' && !lewat);
	// Tanpa "besok" atau "hari ini", karena pratinjau tautan disimpan lama oleh aplikasi chat.
	const uraian = $derived(`${a.description || TAGS[a.tag as Tag]} ${buka ? `${rentang(a.startsAt, a.endsAt, z)}, diajak ${a.host.nama.replace(/\.$/, '')}. ${a.left ? `Masih ada ${a.left} tempat.` : 'Sudah penuh, tersedia daftar tunggu.'}` : a.status === 'cancelled' ? 'Ajakan ini dibatalkan.' : 'Ajakan ini sudah selesai.'}`);
	const rencana = $derived(`Aku mau ngopi di ${a.place.name}${a.place.area ? `, ${a.place.area}` : ''}, ${hariLengkap(a.startsAt, z)} ${rentang(a.startsAt, a.endsAt, z)}, bareng ${data.peserta.filter((p) => p.u.id !== data.saya?.id).map((p) => p.u.nama).join(', ') || 'teman dari ' + data.situs.nama}. Kalau aku belum berkabar setelah itu, tolong telepon aku ya.`);
	async function kabari() {
		try { if (navigator.share) await navigator.share({ text: rencana }); else { await navigator.clipboard.writeText(rencana); tersalin = true; setTimeout(() => (tersalin = false), 3000); } } catch { /* dibatalkan pengguna */ }
	}
	const lain = $derived(data.peserta.filter((p) => p.u.id !== data.saya?.id));
</script>
<Seo judul="Ngopi bareng di {a.place.name}, {hariLengkap(a.startsAt, z)}" uraian={uraian} gambar="/a/{a.code}/kartu?jenis=og&v={a.status}-{a.left}" alt="Kartu ajakan ngopi di {a.place.name}" rahasia />

<div class="petak"><Peta style={data.peta.style} center={a.place} zoom={15} padAtas={50} interaktif={false} titik={[{ id: 'x', lat: a.place.lat, lng: a.place.lng, label: '', aria: a.place.name }]} />
	<div class="baris antara atasnya">
		<a class="ikon angkat" href="/" aria-label="Kembali ke peta"><Icon n="kembali" /></a>
		{#if !data.tamu}<span class="baris"><a class="ikon angkat" href="/a/{a.code}/bagikan" aria-label="Bagikan ajakan"><Icon n="bagi" /></a>{#if !data.me?.isHost}<button class="ikon angkat" aria-label="Laporkan host" onclick={() => (lapor = true)}><Icon n="bendera" /></button>{/if}</span>{/if}
	</div>
</div>
<main class="halaman lebar tata">
	<div class="tumpuk">
		<div class="tumpuk rapat">
			<span class="baris bungkus"><span class="tanda gelap">{TAGS[a.tag as Tag].toUpperCase()}</span>{#if a.status === 'cancelled'}<span class="tanda merah">Dibatalkan</span>{:else if !buka}<span class="tanda">Selesai</span>{:else if mulai}<span class="tanda hijau">Sedang berlangsung</span>{/if}{#if a.place.partner}<span class="tanda biru">Kafe sahabat</span>{/if}</span>
			<h1>{a.place.name}</h1>
			<p class="redup kecil" style="font-weight:600">{alamatRingkas(a.place)}</p>
		</div>
		<FotoKafe tempat={a.place} boleh={!data.tamu && data.bolehFoto} google={data.google} />
		<dl class="kisi">
			<div><dt>Tanggal</dt><dd>{hariLengkap(a.startsAt, z)}</dd></div><div><dt>Jam</dt><dd>{rentang(a.startsAt, a.endsAt, z)}</dd></div>
			<div><dt>Terbuka untuk</dt><dd>{AUDIENCE[a.audience]}</dd></div><div><dt>Tempat tersisa</dt><dd>{a.left ? `${a.left} dari ${a.guests} orang` : 'Penuh'}</dd></div>
		</dl>
		{#if a.description}<p style="font-size:16px">“{a.description}”</p>{/if}

		<section class="kotak angkat tumpuk" style="gap:12px">
			<div class="baris"><Avatar u={a.host} s={48} /><div class="mulur"><span class="mini redup" style="font-weight:700">Host</span><br /><b>{a.host.nama}, {a.host.umur}</b>{#if !data.tamu}{' '}<Gender g={a.hostGender} />{/if}<br /><Trust u={a.host} /></div>{#if !data.tamu}<a class="btn kecil" href="/u/{a.host.id}">Profil</a>{/if}</div>
			{#if a.host.bio}<p class="kecil bio">{a.host.bio}</p>{:else if data.me?.isHost && buka}<a class="kecil" href="/akun#profil">Tulis siapa kamu, supaya calon teman ngopi lebih kenal</a>{/if}
		</section>

		{#if data.menunggu.length}
			<section class="kotak tumpuk"><h2>Minta gabung</h2>
				{#each data.menunggu as u (u.id)}
					<div class="baris bungkus"><Avatar {u} /><a class="mulur" href="/u/{u.id}" style="text-decoration:none"><b>{u.nama}, {u.umur}</b><br /><Trust {u} />{#if u.bio}<br /><span class="mini">{u.bio}</span>{/if}</a>{#if data.linkedin[u.id] && u.id !== data.saya?.id}<a class="mini tebal" href={data.linkedin[u.id]} target="_blank" rel="noopener noreferrer">LinkedIn</a>{/if}
						<form method="POST" action="?/putuskan" {@attach enhance()} class="baris"><input type="hidden" name="id" value={u.id} /><button class="btn kecil" name="terima" value="0">Tolak</button><button class="btn kecil hijau" name="terima" value="1">Terima</button></form></div>
				{/each}
			</section>
		{/if}

		{#if lain.length || (data.peserta.length && data.me)}
			<section class="tumpuk" style="gap:8px"><h2>{a.status === 'completed' && data.me?.status === 'joined' ? 'Siapa yang datang?' : 'Yang ikut'}</h2>
				{#each data.peserta as p (p.u.id)}
					<div class="baris bungkus orang"><a class="baris mulur" href="/u/{p.u.id}" style="text-decoration:none"><Avatar u={p.u} s={36} /><span><b class="kecil">{p.u.id === data.saya?.id ? 'Kamu' : `${p.u.nama}, ${p.u.umur}`}</b>{#if p.isHost}{' '}<span class="mini redup">· host</span>{/if}</span></a>{#if data.linkedin[p.u.id] && p.u.id !== data.saya?.id}<a class="mini tebal" href={data.linkedin[p.u.id]} target="_blank" rel="noopener noreferrer">LinkedIn</a>{/if}
						{#if a.status === 'completed' && data.me?.status === 'joined' && p.u.id !== data.saya?.id}
							<form method="POST" action="?/hadir" {@attach enhance()} class="baris"><input type="hidden" name="id" value={p.u.id} />
								<button class={['btn kecil', { hijau: data.suara[p.u.id] === true }]} name="datang" value="1" aria-pressed={data.suara[p.u.id] === true}>Datang</button><button class={['btn kecil', { gelap: data.suara[p.u.id] === false }]} name="datang" value="0" aria-pressed={data.suara[p.u.id] === false}>Tidak</button></form>
						{:else if p.sampai}<span class="tanda hijau">Sudah sampai</span>{:else if p.jadi && buka}<span class="tanda">Jadi datang</span>{/if}</div>
				{/each}
			</section>
		{/if}
		<div class="putus baris" style="align-items:flex-start"><Icon n="awas" /><p class="kecil">Ketemu di dalam kafe dan bayar pesanan masing-masing. {data.situs.nama} hanya mewadahi; pertemuan jadi tanggung jawab tiap peserta. <a href="/legal/tips-aman">Tips aman</a></p></div>
		{#if data.me?.status === 'joined' && buka && lain.length}<button class="btn" onclick={kabari}><Icon n="perisai" />{tersalin ? 'Rencana tersalin' : 'Kabari teman soal rencana ini'}</button>{/if}
		{#if data.me?.isHost && buka}<button class="teks" style="color:var(--merah);align-self:flex-start" onclick={() => (batal = true)}>Batalkan ajakan</button>{/if}
	</div>

	<aside class="aksi">
		{#if data.aman}<a class="btn utama penuh" href="/a/{a.code}/pulang"><Icon n="perisai" />Sudah pulang aman?</a>{/if}
		{#if data.bingkai}<a class={['btn penuh', { utama: !data.aman }]} href="/a/{a.code}/bingkai"><Icon n="kamera" />Bagikan foto berbingkai</a>{/if}
		{#if form?.message}<p class="pesan salah" role="alert">{form.message}{#if form.fix} <a href="/akun#linkedin">Isi LinkedIn</a>{/if}</p>{/if}
		{#if data.tamu}
			{#if buka && a.left}<a class="btn utama penuh" href="/masuk?next={encodeURIComponent(page.url.pathname)}">Masuk untuk gabung</a><p class="mini redup tengah">Gratis. Khusus {data.minUsia} tahun ke atas.</p>
			{:else}<a class="btn utama penuh" href="/masuk">Lihat ajakan lain</a><p class="mini redup tengah">{a.status === 'cancelled' ? 'Ajakan ini dibatalkan.' : buka ? 'Ajakan ini sudah penuh.' : 'Ajakan ini sudah selesai.'}</p>{/if}
		{:else if data.me?.status === 'joined'}
			{#if data.chat}<a class="btn hijau penuh" href="/a/{a.code}/chat"><Icon n="chat" />Buka chat</a>{/if}
			{#if buka && !data.me.isHost}
				<div class="baris">{#if !data.me.confirmed && !mulai}<form method="POST" action="?/jadi" {@attach enhance()} class="mulur"><button class="btn penuh">Jadi datang</button></form>{/if}<button class="btn mulur bahaya" onclick={() => (batal = true)}>Batal datang</button></div>
				<p class="mini tengah" style="color:var(--hijau);font-weight:700">Kamu sudah gabung. Kami ingatkan sebelum mulai.</p>
			{:else if buka}{#if data.tunggu && 'jumlah' in data.tunggu}<p class="mini tengah"><b>{data.tunggu.jumlah} orang di daftar tunggu.</b></p>{/if}<p class="mini redup tengah">Tempat dan jam terkunci. Untuk mengubahnya, batalkan lalu buat ajakan baru.</p>
			{:else if a.status === 'completed'}<a class={['btn penuh', { utama: !data.aman && !data.bingkai }]} href="/buat?dari={a.code}"><Icon n="ulang" />Ngopi lagi di sini</a>{/if}
		{:else if data.me?.status === 'waiting' && data.tunggu?.sampai}
			<p class="pesan oke"><b>Tempatnya terbuka untukmu.</b> Ambil sebelum pukul {jam(data.tunggu.sampai, z)} {z}, setelah itu ditawarkan ke orang berikutnya.</p>
			<button class="btn utama penuh" onclick={() => (siap = true)}>Ambil tempat</button><form method="POST" action="?/keluar" {@attach enhance()}><button class="btn penuh">Lewati</button></form>
		{:else if data.me?.status === 'waiting'}
			<p class="pesan">Kamu nomor {data.tunggu?.ke} di daftar tunggu. Kalau ada yang batal, kami kabari dan tempatnya ditahan sebentar untukmu.</p><form method="POST" action="?/keluar" {@attach enhance()}><button class="btn penuh">Keluar dari daftar tunggu</button></form>
		{:else if data.me?.status === 'pending'}
			<p class="pesan">Menunggu persetujuan host. Kamu dapat kabar begitu dijawab.</p><form method="POST" action="?/keluar" {@attach enhance()}><button class="btn penuh">Tarik permintaan</button></form>
		{:else if data.halangan}
			<p class="pesan awas">{data.halangan.message}</p>{#if data.halangan.fix}<IsiLinkedin nama={data.namaLengkap} />{/if}
		{:else if !a.left && data.bolehTunggu}<form method="POST" action="?/tunggu" {@attach enhance()}><button class="btn utama penuh">Masuk daftar tunggu</button></form><p class="mini redup tengah">Sudah penuh. Kalau ada yang batal, kamu ditawari sesuai urutan.</p>
		{:else if !a.left}<button class="btn penuh" disabled>Sudah penuh</button>
		{:else}
			<button class="btn utama penuh" onclick={() => (siap = true)}>{a.needsApproval ? 'Minta gabung' : 'Gabung ajakan ini'}</button>
			<p class="mini redup tengah">{a.needsApproval ? 'Host akan memilih siapa yang ikut.' : 'Host dapat kabar. Chat terbuka setelah kamu gabung.'}</p>
		{/if}
	</aside>
</main>

<Lembar bind:buka={siap} judul="Sebelum gabung">
	<ul class="cek"><li>Host-nya {a.host.nama}, {a.host.umur} <Gender g={a.hostGender} /></li><li>Aku datang {hariRelatif(a.startsAt, z).toLowerCase()} jam {rentang(a.startsAt, a.endsAt, z)}.</li><li>Aku ketemu di dalam {a.place.name}, tidak pindah tempat.</li><li>Kalau batal, aku kabari lewat aplikasi. Tidak datang tanpa kabar tercatat di profil.</li></ul>
	<form method="POST" action="?/gabung" {@attach enhance(() => async ({ update }) => { siap = false; await update(); })}><button class="btn utama penuh">{a.needsApproval ? 'Kirim permintaan' : 'Ya, aku gabung'}</button></form>
</Lembar>
<Lembar bind:buka={batal} judul={data.me?.isHost ? 'Batalkan ajakan?' : 'Batal datang?'}>
	{#if data.me?.isHost}
		<form method="POST" action="?/batalkan" class="tumpuk" {@attach enhance()}><label class="isian">Alasan (dikirim ke peserta)<input name="alasan" maxlength="200" placeholder="Maaf, mendadak ada urusan" /></label><button class="btn bahaya">Batalkan ajakan</button></form>
	{:else}<p>Tempatmu dibuka lagi untuk orang lain, dan host dikabari.</p><form method="POST" action="?/keluar" {@attach enhance(() => async ({ update }) => { batal = false; await update(); })}><button class="btn bahaya penuh">Ya, batal datang</button></form>{/if}
</Lembar>
{#if !data.tamu}<Lapor bind:buka={lapor} orang={a.host} kode={a.code} />{/if}

<style>
	.petak { position: relative; height: clamp(130px, 21dvh, 190px); border-bottom: var(--b); overflow: hidden; } .atasnya { position: absolute; inset: calc(14px + env(safe-area-inset-top)) 16px auto; z-index: 4; }
	.kisi { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; } .kisi div { background: var(--putih); border: var(--b); border-radius: var(--r); padding: 10px 12px; } dt { font-size: 12.5px; font-weight: 700; color: var(--redup); } dd { font-weight: 800; }
	.orang { padding: 8px 0; border-bottom: 1.5px solid var(--garis); } .tengah { text-align: center; }
	.aksi { position: sticky; bottom: calc(var(--nav) + env(safe-area-inset-bottom)); margin: 0 -16px; padding: 12px 16px 14px; background: var(--putih); border-top: var(--b); display: flex; flex-direction: column; gap: 8px; z-index: 5; }
	.halaman { padding-bottom: 0; } .cek { display: flex; flex-direction: column; gap: 10px; padding-left: 20px; list-style: disc; }
	@media (min-width: 900px) { .petak { height: clamp(150px, 25dvh, 260px); } .tata { display: grid; grid-template-columns: minmax(0, 1fr) 380px; gap: 32px; align-items: start; padding: clamp(16px, 3dvh, 28px) 24px clamp(18px, 3.4dvh, 40px); } .aksi { bottom: auto; top: calc(var(--head) + 20px); margin: 0; padding: 18px; border: var(--b); border-radius: 18px; box-shadow: var(--bayang); } }
</style>
