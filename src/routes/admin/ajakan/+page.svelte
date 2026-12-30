<script lang="ts">
	import { enhance } from '$app/forms';
	import Lembar from '#lib/ui/Lembar.svelte';
	import { AUDIENCE } from '#lib/shared/rules.ts';
	import { hari, rentang } from '#lib/shared/time.ts';
	let { data, form } = $props();
	let pilih = $state<(typeof data.rows)[number] | null>(null), buka = $state(false);
	const S: Record<string, [string, string]> = { open: ['Terbuka', 'hijau'], completed: ['Selesai', ''], cancelled: ['Dibatalkan', 'merah'], removed: ['Dihentikan admin', 'merah'] };
</script>
<svelte:head><title>Ajakan · Admin</title></svelte:head>
<h1>Ajakan</h1>
{#if form?.ok}<p class="pesan oke">{form.ok}</p>{/if}{#if form?.message}<p class="pesan salah" role="alert">{form.message}</p>{/if}
<form class="baris bungkus"><input class="polos" style="max-width:320px" type="search" name="q" value={data.q} placeholder="Kafe, nama host, atau kode" aria-label="Cari ajakan" /><select class="polos" style="width:auto" name="status" value={data.s} aria-label="Status"><option value="aktif">Aktif</option><option value="semua">Semua</option></select><button class="btn">Cari</button></form>
{#if data.rows.length}<div class="tbl"><table><thead><tr><th scope="col">Kafe</th><th scope="col">Waktu</th><th scope="col">Host</th><th scope="col">Tamu</th><th scope="col">Status</th><th scope="col"><span class="sr">Tindakan</span></th></tr></thead><tbody>{#each data.rows as r (r.code)}<tr><th scope="row"><a href="/a/{r.code}">{r.kafe}</a><br /><span class="mini redup">{r.area} · {r.code}</span></th><td>{hari(r.at, r.tz)}<br /><span class="mini redup">{rentang(r.at, r.end, r.tz)}</span></td><td><a href="/admin/pengguna/{r.host.id}">{r.host.nama}</a><br /><span class="mini redup">{AUDIENCE[r.audience]}</span></td><td>{r.n}/{r.guests}</td><td><span class={['tanda', S[r.status][1]]}>{S[r.status][0]}</span></td><td>{#if r.status === 'open'}<button class="btn kecil bahaya" onclick={() => { pilih = r; buka = true; }}>Hentikan</button>{/if}</td></tr>{/each}</tbody></table></div>
{:else}<p class="putus">Tidak ada ajakan yang cocok.</p>{/if}
<div class="baris">{#if data.hal > 1}<a class="btn kecil" href="?q={encodeURIComponent(data.q)}&status={data.s}&hal={data.hal - 1}">Sebelumnya</a>{/if}{#if data.lanjut}<a class="btn kecil" href="?q={encodeURIComponent(data.q)}&status={data.s}&hal={data.hal + 1}">Berikutnya</a>{/if}</div>
<Lembar bind:buka judul="Hentikan ajakan?"><p>{pilih?.kafe}, {pilih?.host.nama}. Semua peserta dikabari.</p><form method="POST" action="?/hentikan" class="tumpuk" {@attach enhance(() => async ({ update }) => { buka = false; await update(); })}><input type="hidden" name="kode" value={pilih?.code} /><label class="isian">Alasan<input name="alasan" required minlength="5" maxlength="200" /></label><button class="btn bahaya">Hentikan ajakan</button></form></Lembar>
