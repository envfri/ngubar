<script lang="ts">
	import { enhance } from '$app/forms';
	import Avatar from '#lib/ui/Avatar.svelte';
	import { LAPORAN } from '#lib/shared/rules.ts';
	import { hariLengkap, lalu } from '#lib/shared/time.ts';
	let { data, form } = $props();
	let jenis = $state('warning');
	const S: Record<string, string> = { active: 'Aktif', restricted: 'Dibatasi', suspended: 'Ditangguhkan', closed: 'Ditutup', warning: 'Peringatan', restrict: 'Dibatasi', suspend: 'Ditangguhkan', close: 'Ditutup', restore: 'Dipulihkan' }, N: Record<string, string> = { tunggu: 'Menunggu dicek', disetujui: 'Disetujui', ditolak: 'Ditolak' };
</script>
<svelte:head><title>{data.u.nama} · Admin</title></svelte:head>
<a href="/admin/pengguna" class="kecil tebal">← Semua pengguna</a>
<div class="baris"><Avatar u={data.p} s={56} /><div><h1>{data.u.nama}</h1><span class="tanda">{S[data.u.status]}{data.u.hidden ? ' · disembunyikan' : ''}</span> <a class="kecil" href="/u/{data.u.id}">Profil publik</a></div></div>
{#if form?.ok}<p class="pesan oke">{form.ok}</p>{/if}{#if form?.message}<p class="pesan salah" role="alert">{form.message}</p>{/if}
<div class="kisi">
	<div class="tumpuk">
		<section class="kotak tumpuk"><h2>Identitas</h2><div><div class="atur"><span>Nama di profil</span><span>{data.u.nama}</span></div>{#each data.ids as i (i.p)}<div class="atur"><span>Google<small>{i.email}</small></span><span>{i.nama}</span></div>{/each}<div class="atur"><span>LinkedIn{#if data.u.li}<small>{N[data.u.li.cek ?? '']}{data.u.li.alasan ? `: ${data.u.li.alasan}` : ''}</small>{/if}</span><span>{#if data.u.li}<a href={data.u.li.url} target="_blank" rel="noopener noreferrer">{data.u.li.username}</a>{:else}Belum diisi{/if}</span></div></div>{#if data.mental}<form method="POST" action="?/emailLagi" class="pesan awas tumpuk" style="gap:8px" {@attach enhance()}><span>Email mental: {data.mental}. Pengiriman ke alamat ini dihentikan.</span><button class="btn kecil">Coba kirim lagi</button></form>{/if}{#if data.u.li?.cek === 'tunggu'}<a class="btn kecil" href="/admin/linkedin">Buka antrean</a>{/if}</section>
		<form class="kotak tumpuk" method="POST" action="?/data" {@attach enhance(() => async ({ update }) => update({ reset: false }))}><h2>Data akun</h2><label class="isian">Nama<input name="nama" value={data.u.nama} required /></label><label class="isian">Tanggal lahir<input type="date" name="lahir" value={data.u.lahir} required /></label><label class="isian">Gender<select name="gender" required value={data.u.gender ?? ''}>{#if !data.u.gender}<option value="" disabled>Belum dipilih</option>{/if}<option value="cewek">Cewek</option><option value="cowok">Cowok</option></select></label><p class="mini redup">Email {data.u.email} · HP {data.u.nomor} (belum diverifikasi) · bergabung {hariLengkap(data.u.at)}</p><button class="btn">Simpan data</button></form>
	</div>
	<div class="tumpuk">
		<form class="kotak tumpuk" method="POST" action="?/sanksi" {@attach enhance()}><h2>Tindakan</h2>{#if data.u.alasan}<p class="pesan awas kecil">{data.u.alasan}{#if data.u.until} Sampai {hariLengkap(data.u.until)}.{/if}</p>{/if}<label class="isian">Jenis<select name="jenis" bind:value={jenis}><option value="warning">Peringatan</option><option value="restrict">Batasi sementara</option><option value="suspend">Tangguhkan</option><option value="close">Tutup akun</option><option value="restore">Pulihkan akun</option></select></label>{#if jenis === 'restrict'}<label class="isian">Berapa hari<input type="number" name="hari" value="14" min="1" max="365" /></label>{/if}<label class="isian">Alasan (dibaca orangnya)<textarea name="alasan" rows="2" required minlength="5" maxlength="500"></textarea></label><button class="btn utama">Terapkan</button></form>
		<section class="kotak"><h2>Riwayat</h2><div class="atur"><span>Host / gabung</span><span>{data.n.host} / {data.n.ikut}</span></div><div class="atur"><span>Tidak datang, setahun</span><span>{data.absen}</span></div>{#each data.laporan as r (r.id)}<div class="atur"><a href="/admin/laporan/{r.id}">Laporan: {LAPORAN[r.category]?.label}</a><span class="mini redup">{lalu(r.at)}</span></div>{/each}{#each data.sanksi as s (s.id)}<div class="atur"><span>{S[s.kind]}<small>{s.reason}</small></span><span class="mini redup">{lalu(s.at)}</span></div>{/each}</section>
		{#if data.bolehHapus}<details class="kotak"><summary style="cursor:pointer;font-weight:800;color:var(--merah)">Hapus pengguna permanen</summary><form method="POST" action="?/hapus" class="tumpuk" style="padding-top:12px" {@attach enhance()}>
			<p class="kecil">Profil, riwayat, foto, pesan, dan laporan tentang orang ini hilang dan tidak bisa dikembalikan. Ajakan yang masih terbuka dibatalkan, dan pesertanya dikabari.</p>
			{#if data.laporan.some((r) => r.status === 'open')}<p class="pesan awas kecil">Masih ada laporan yang belum ditinjau. Kalau dihapus, buktinya ikut hilang. Untuk pelanggar, lebih baik pakai Tutup akun.</p>{/if}
			<label class="centang"><input type="checkbox" name="tolak" />Tolak email, nomor, dan LinkedIn-nya mendaftar lagi</label>
			<label class="isian">Ketik HAPUS untuk melanjutkan<input name="yakin" required autocomplete="off" autocapitalize="characters" /></label><button class="btn bahaya">Hapus permanen</button></form></details>{/if}
	</div>
</div>
