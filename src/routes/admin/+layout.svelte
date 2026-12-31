<script lang="ts">
	import Merek from '#lib/ui/Merek.svelte';
	import { page } from '$app/state';
	let { data, children } = $props();
	const M: [string, string, string[], keyof typeof data.antrean | null][] = [
		['/admin', 'Ringkasan', ['owner', 'moderator', 'content'], null], ['/admin/laporan', 'Laporan & moderasi', ['owner', 'moderator'], 'laporan'], ['/admin/ajakan', 'Ajakan', ['owner', 'moderator'], null], ['/admin/pengguna', 'Pengguna', ['owner', 'moderator'], null], ['/admin/linkedin', 'Cek LinkedIn', ['owner', 'moderator'], 'linkedin'],
		['/admin/tempat', 'Tempat & kafe', ['owner', 'moderator', 'content'], 'tempat'], ['/admin/kategori', 'Kategori kegiatan', ['owner', 'content'], null], ['/admin/notifikasi', 'Notifikasi & template', ['owner', 'content'], null], ['/admin/konten', 'Konten & legal', ['owner', 'content'], null],
		['/admin/donasi', 'Donasi', ['owner', 'content'], null], ['/admin/konfigurasi', 'Konfigurasi', ['owner'], null], ['/admin/integrasi', 'Integrasi', ['owner'], null], ['/admin/peran', 'Peran admin', ['owner'], null], ['/admin/log', 'Log audit', ['owner'], null]
	];
	const PERAN: Record<string, string> = { owner: 'Pemilik', moderator: 'Moderator', content: 'Pengelola konten' };
	const p = $derived(page.url.pathname), aktif = (h: string) => (h === '/admin' ? p === h : p.startsWith(h));
	const kunci = $derived(p === '/admin/2fa');
</script>
<svelte:head><meta name="robots" content="noindex" /></svelte:head>
{#if kunci}{@render children()}{:else}
<div class="adm">
	<aside><p class="mk"><Merek s={36} />{data.situs} Admin</p>
		<nav aria-label="Menu admin">{#each M.filter((m) => m[2].includes(data.admin.role)) as [h, l, , q] (h)}<a href={h} aria-current={aktif(h) ? 'page' : undefined}>{l}{#if q && data.antrean[q]}<b>{data.antrean[q]}</b>{/if}</a>{/each}</nav>
		<div class="kaki"><span>{data.admin.nama}<br /><small>{PERAN[data.admin.role]}</small></span><a href="/">Buka aplikasi</a></div></aside>
	<main>{@render children()}</main>
</div>{/if}
<style>
	.adm { min-height: 100dvh; display: flex; } aside { width: 244px; flex: none; background: var(--tinta); color: #fff; padding: 20px 14px; display: flex; flex-direction: column; gap: 12px; position: sticky; top: 0; height: 100dvh; overflow-y: auto; }
	.mk { display: flex; align-items: center; gap: 10px; font-size: 18px; font-weight: 800; letter-spacing: -0.5px; padding: 0 8px; }
	nav { display: flex; flex-direction: column; gap: 2px; } nav a { display: flex; align-items: center; justify-content: space-between; min-height: 42px; padding: 0 12px; border-radius: 12px; font-size: 14px; font-weight: 700; text-decoration: none; white-space: nowrap; } nav a:hover { color: var(--kuning); } nav a[aria-current] { background: var(--kuning); color: var(--tinta); } nav b { padding: 1px 8px; border-radius: 9px; background: var(--kuning); color: var(--tinta); font-size: 12px; } nav a[aria-current] b { background: var(--tinta); color: #fff; }
	.kaki { margin-top: auto; padding: 12px; font-size: 13.5px; font-weight: 700; display: flex; justify-content: space-between; gap: 8px; border-top: 1px solid #33473d; } small { font-weight: 600; opacity: 0.85; }
	main { flex: 1; width: 100%; min-width: 0; padding: clamp(16px, 3dvh, 28px) 32px clamp(18px, 3.4dvh, 40px); display: flex; flex-direction: column; gap: 20px; max-width: 2400px; margin: 0 auto; }
	@media (max-width: 860px) { .adm { flex-direction: column; } aside { width: 100%; height: auto; position: static; padding: 12px; gap: 8px; } nav { flex-direction: row; overflow-x: auto; } .kaki { margin: 0; padding: 8px 8px 0; } main { padding: 14px 16px 20px; gap: 14px; } }
	:global(.adm .tanda) { white-space: normal; } :global(.adm h1) { font-size: 26px; } :global(.adm .tbl) { position: relative; overflow-x: auto; border: var(--b); border-radius: 16px; background: var(--putih); }
	:global(.adm table) { width: 100%; min-width: 760px; border-collapse: collapse; font-size: 14px; } :global(.adm th), :global(.adm td) { padding: 11px 14px; text-align: left; vertical-align: top; border-bottom: 1.5px solid var(--garis); } :global(.adm thead th) { background: var(--latar); font-size: 12.5px; font-weight: 800; border-bottom: var(--b); } :global(.adm tbody tr:last-child > *) { border-bottom: 0; }
	:global(.adm .kisi) { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(320px, 100%), 1fr)); gap: 16px; align-items: start; }
	/* Kartu yang tingginya berbeda-beda disusun rapat ke bawah, tanpa celah kosong. */
	:global(.adm .susun) { columns: 350px; column-gap: 16px; } :global(.adm .susun > *) { break-inside: avoid; margin-bottom: 16px; }
	:global(.adm .atur) { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 52px; padding: 6px 0; border-bottom: 1.5px solid #e1e6dd; font-size: 14px; font-weight: 700; } :global(.adm .atur:last-child) { border-bottom: 0; } :global(.adm .atur small) { display: block; font-size: 12.5px; font-weight: 600; color: var(--redup); line-height: 1.4; }
	:global(.adm .num) { width: 110px; min-height: 40px; padding: 4px 10px; background: var(--latar); border: var(--b); border-radius: 10px; font-size: 14.5px; font-weight: 700; flex: none; } :global(.adm .lebar2) { width: min(190px, 52%); } :global(.adm .num[type='time']) { width: 132px; }
</style>
