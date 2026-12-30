<script lang="ts">
	import { enhance } from '$app/forms';
	import Avatar from '#lib/ui/Avatar.svelte';
	import { LAPORAN } from '#lib/shared/rules.ts';
	import { hari, jam, lalu } from '#lib/shared/time.ts';
	let { data, form } = $props();
	let aksi = $state('warning');
	const S: Record<string, string> = { active: 'Aktif', restricted: 'Dibatasi', suspended: 'Ditangguhkan', closed: 'Ditutup', warning: 'Peringatan', restrict: 'Dibatasi', suspend: 'Ditangguhkan', close: 'Ditutup', restore: 'Dipulihkan' };
</script>
<svelte:head><title>Laporan #{data.r.id} · Admin</title></svelte:head>
<a href="/admin/laporan" class="kecil tebal">← Semua laporan</a>
<h1>{LAPORAN[data.r.category]?.label} · #{data.r.id}</h1>
{#if form && 'message' in form && form.message}<p class="pesan salah" role="alert">{form.message}</p>{/if}{#if form && 'ok' in form && form.ok}<p class="pesan oke">{form.ok}</p>{/if}
<div class="kisi">
	<div class="tumpuk">
		<section class="kotak tumpuk"><div class="baris"><Avatar u={data.orang} s={48} /><span class="mulur"><a href="/admin/pengguna/{data.orang.id}"><b>{data.orang.nama}, {data.orang.umur}</b></a><br /><span class="tanda">{S[data.akun.status]}{data.akun.hidden ? ' · disembunyikan' : ''}</span></span></div>
			<p class="mini redup">Dilaporkan {data.pelapor?.nama ?? 'pengguna yang sudah dihapus'} · {lalu(data.r.at)}</p><p>{data.r.detail || 'Pelapor tidak menulis penjelasan.'}</p>
			{#if data.ajakan}<p class="kecil">Ajakan: <a href="/a/{data.ajakan.code}">{data.ajakan.kafe}</a>, {hari(data.ajakan.at)}</p><div class="baris bungkus"><form method="POST" action="?/chat" {@attach enhance()}><button class="btn kecil">Buka chat (dicatat)</button></form>{#if data.ajakan.status === 'open'}<form method="POST" action="?/hentikan" {@attach enhance()}><button class="btn kecil bahaya">Hentikan ajakan</button></form>{/if}</div>{/if}</section>
		{#if form && 'chat' in form && form.chat}<section class="kotak tumpuk" style="gap:8px;max-height:420px;overflow:auto"><h2>Isi chat</h2>{#each form.chat as m (m.id)}<p class={['kecil', { dia: m.dia }]}><b>{m.nama ?? 'Sistem'}</b> <span class="mini redup">{jam(m.at)}</span><br />{m.body}{#if m.photo}<br /><a href={m.photo} target="_blank">Lihat foto</a>{/if}</p>{:else}<p>Kosong.</p>{/each}</section>{/if}
	</div>
	<div class="tumpuk">
		{#if data.r.status === 'open'}<form class="kotak tumpuk" method="POST" action="?/putus" {@attach enhance()}><h2>Keputusan</h2>
			{#each [['tolak', 'Tolak laporan', 'Tidak terbukti. Akun dipulihkan bila tidak ada laporan lain.'], ['warning', 'Peringatan', 'Tertulis, tampil di akunnya.'], ['restrict', 'Batasi sementara', 'Tidak bisa host, gabung, atau chat.'], ['suspend', 'Tangguhkan', 'Sampai dipulihkan admin.'], ['close', 'Tutup akun', 'Permanen. Email dan nomornya ditolak mendaftar lagi.']] as [k, l, d] (k)}<label class="centang"><input type="radio" name="aksi" value={k} bind:group={aksi} /><span>{l}<br /><span class="mini redup">{d}</span></span></label>{/each}
			{#if aksi === 'restrict'}<label class="isian">Berapa hari<input type="number" name="hari" value="14" min="1" max="365" /></label>{/if}{#if aksi !== 'tolak'}<label class="isian">Alasan (dibaca orangnya)<textarea name="alasan" rows="3" required minlength="5" maxlength="500"></textarea></label>{/if}
			<label class="centang"><input type="checkbox" name="semua" checked />Selesaikan semua laporan terbuka tentang orang ini</label><button class="btn utama">Terapkan</button></form>
		{:else}<p class="pesan oke">Selesai: {data.r.resolution}</p>{/if}
		<section class="kotak"><h2>Riwayat</h2>{#each data.lain as l (l.id)}<div class="atur"><a href="/admin/laporan/{l.id}">{LAPORAN[l.category]?.label}</a><span class="mini redup">{lalu(l.at)}</span></div>{/each}{#each data.sanksi as s (s.id)}<div class="atur"><span>{S[s.kind]}<small>{s.reason}</small></span><span class="mini redup">{lalu(s.at)}</span></div>{/each}{#if !data.lain.length && !data.sanksi.length}<p class="kecil redup">Belum ada laporan atau sanksi lain.</p>{/if}</section>
	</div>
</div>
<style>.dia { background: var(--merah-muda); padding: 6px 10px; border-radius: 10px; }</style>
