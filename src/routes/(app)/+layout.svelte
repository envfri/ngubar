<script lang="ts">
	import Merek from '#lib/ui/Merek.svelte';
	import { onMount } from 'svelte';
	import { goto, invalidate } from '$app/navigation';
	import { page } from '$app/state';
	import Avatar from '#lib/ui/Avatar.svelte';
	import Icon, { type IconName } from '#lib/ui/Icon.svelte';
	import { onLive, startLive } from '#lib/ui/live.svelte.ts';
	let { data, children } = $props();
	const path = $derived(page.url.pathname);
	const chatPanel = $derived(page.route.id === '/(app)/chat');
	const chatRoom = $derived(page.route.id === '/(app)/a/[code]/chat');
	const nav: { href: string; n: IconName; l: string }[] = [
		{ href: '/', n: 'peta', l: 'Peta' }, { href: '/ajakanku', n: 'kalender', l: 'Ajakanku' }, { href: '/chat', n: 'chat', l: 'Chat' }
	];
	const on = (h: string) => (h === '/' ? path === '/' : path.startsWith(h));
	let toast = $state<{ title: string; body: string; url: string } | null>(null);
	let timer: ReturnType<typeof setTimeout>;
	const muncul = (x: typeof toast) => { toast = x; clearTimeout(timer); timer = setTimeout(() => (toast = null), 7000); };

	onMount(() => {
		if (!data.saya) return;
		const stop = startLive();
		const off = onLive((e) => {
			if (e.type === 'notif') { muncul({ title: e.title, body: e.body, url: e.url }); invalidate('app:lencana'); }
			else if (e.type === 'pesan') {
				const di = page.url.pathname === `/a/${e.code}/chat`;
				if (!di && e.pesan.userId && e.pesan.userId !== data.saya?.id) muncul({ title: 'Pesan baru', body: e.pesan.kind === 'photo' ? 'Mengirim foto' : e.pesan.body, url: `/a/${e.code}/chat` });
				invalidate('app:lencana');
			}
		});
		return () => { off(); stop(); };
	});
</script>
<svelte:head>{#if page.route.id !== '/(app)/a/[code]'}<meta name="robots" content="noindex" />{/if}</svelte:head>

<div class={['app', { peta: path === '/' && !!data.saya, ruang: chatRoom, panel: chatPanel, tamu: !data.saya }]}>
	<header class="atas">
		<a class="merek" href="/"><Merek />{data.situs.nama}</a>
		{#if data.saya}
			<nav aria-label="Menu">{#each nav as i (i.href)}<a href={i.href} aria-current={on(i.href) ? 'page' : undefined}>{i.l}{#if i.href === '/chat' && data.lencana.chat}<span class="titik">{data.lencana.chat}</span>{/if}</a>{/each}</nav>
			<div class="baris kanan">
				{#if data.situs.donasi}<a class="teks" href="/donasi">Donasi</a>{/if}
				{#if data.saya.admin}<a class="teks" href="/admin" data-sveltekit-reload>Admin</a>{/if}
				<a class="ikon" href="/notifikasi" aria-label="Notifikasi{data.lencana.notif ? `, ${data.lencana.notif} belum dibaca` : ''}"><Icon n="lonceng" />{#if data.lencana.notif}<span class="titik pojok">{data.lencana.notif}</span>{/if}</a>
				<a class="btn utama kecil" href="/buat"><Icon n="tambah" s={16} w={2.8} />Buat ajakan</a>
				<a href="/akun" aria-label="Akun saya" style="text-decoration:none"><Avatar u={data.saya} s={44} /></a>
			</div>
		{:else}<a class="btn utama kecil kanan" href="/masuk?next={encodeURIComponent(path)}">Masuk</a>{/if}
	</header>

	{#if data.status}<p class="status" role="status"><Icon n="awas" s={18} />{data.status} <a href="/akun">Lihat detail</a></p>{/if}
	<!-- Satu ajakan melengkapi data saja pada satu waktu, supaya tidak memakan layar. -->
	{#if data.linkedin && path !== '/akun' && path !== '/buat'}<p class="status kuning" role="status"><Icon n="awas" s={18} />{data.linkedin.message}{#if data.linkedin.isi} <a href="/akun#linkedin">Isi sekarang</a>{/if}</p>
	{:else if data.saya && !data.saya.gender && path !== '/akun'}<p class="status kuning" role="status"><Icon n="awas" s={18} />Kamu cewek atau cowok? <a href="/akun#gender">Pilih sekarang</a></p>{/if}
	<div class="isi">{@render children()}</div>

	{#if data.saya && !chatRoom}
		<nav class="bawah" aria-label="Navigasi utama">
			{#each nav.slice(0, 2) as i (i.href)}<a href={i.href} aria-current={on(i.href) ? 'page' : undefined}><Icon n={i.n} s={22} w={2} fill={on(i.href) ? 'var(--kuning)' : 'none'} />{i.l}</a>{/each}
			<a class="plus" href="/buat" aria-label="Buat ajakan"><Icon n="tambah" s={26} w={2.6} /></a>
			<a href="/chat" aria-current={on('/chat') ? 'page' : undefined}><span class="rel"><Icon n="chat" s={22} w={2} fill={on('/chat') ? 'var(--kuning)' : 'none'} />{#if data.lencana.chat}<span class="titik pojok">{data.lencana.chat}</span>{/if}</span>Chat</a>
			<a href="/akun" aria-current={on('/akun') || on('/notifikasi') ? 'page' : undefined}><span class="rel"><Icon n="orang" s={22} w={2} fill={on('/akun') ? 'var(--kuning)' : 'none'} />{#if data.lencana.notif}<span class="titik pojok">{data.lencana.notif}</span>{/if}</span>Akun</a>
		</nav>
	{/if}
</div>
<div aria-live="polite" class="tempat-toast">
	{#if toast}<div class="toast"><button onclick={() => { const u = toast!.url; toast = null; goto(u); }}><b>{toast.title}</b><span>{toast.body}</span></button><button class="tutup" aria-label="Tutup kabar" onclick={() => (toast = null)}><Icon n="tutup" s={18} /></button></div>{/if}
</div>

<style>
	.app { min-height: 100dvh; display: flex; flex-direction: column; }
	.isi { flex: 1; display: flex; flex-direction: column; position: relative; padding-bottom: calc(var(--nav) + env(safe-area-inset-bottom)); }
	/* Peta dan chat pas satu layar. Sisanya dibagi flex, jadi baris peringatan di atas tidak mendorong isinya keluar layar. */
	.app.ruang, .app.peta { height: 100dvh; overflow: hidden; } .ruang > .isi, .peta > .isi { min-height: 0; } .status { flex: none; }
	.ruang .isi, .tamu .isi { padding-bottom: 0; --nav: 0px; }
	.atas { display: none; }
	.tamu .atas { display: flex; }
	.atas { align-items: center; gap: 24px; min-height: var(--head); padding: 12px 24px; background: var(--putih); border-bottom: var(--b); position: sticky; top: 0; z-index: 20; }
	.merek { display: flex; align-items: center; gap: 10px; font-size: 24px; font-weight: 800; letter-spacing: -1px; text-decoration: none; }
	.atas nav { display: flex; gap: 6px; }
	.atas nav a { position: relative; display: flex; align-items: center; gap: 6px; height: 44px; padding: 0 16px; border-radius: 22px; font-size: 14.5px; font-weight: 700; text-decoration: none; }
	.atas nav a[aria-current] { background: var(--tinta); color: var(--kuning); }
	.kanan { margin-left: auto; gap: 14px; } .kanan .ikon { position: relative; }
	.titik { min-width: 20px; height: 20px; padding: 0 5px; border-radius: 10px; background: var(--merah); color: #fff; font-size: 11.5px; font-weight: 800; display: inline-grid; place-items: center; line-height: 1; }
	.pojok { position: absolute; top: -8px; right: -10px; } .rel { position: relative; display: inline-flex; }
	.bawah { position: fixed; inset: auto 0 0; z-index: 20; height: calc(var(--nav) + env(safe-area-inset-bottom)); padding: 0 6px env(safe-area-inset-bottom); background: var(--putih); border-top: var(--b); display: flex; align-items: center; }
	.bawah a { flex: 1; height: 56px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; font-size: 11.5px; font-weight: 700; color: var(--redup); text-decoration: none; }
	.bawah a[aria-current] { color: var(--tinta); font-weight: 800; }
	.bawah .plus { flex: none; width: 64px; margin: 0 4px 8px; background: var(--kuning); color: var(--tinta); border: var(--b); border-radius: 18px; box-shadow: var(--bayang); }
	.status { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 10px 16px; background: var(--merah-muda); border-bottom: var(--b); font-size: 14px; font-weight: 700; }
	.status.kuning { background: #ffe9bf; }
	/* Saat mengetik, layar memendek karena papan ketik. Menu bawah disembunyikan supaya isian tetap terlihat. */
	@media (max-height: 520px) and (max-width: 899px) { :global(body:has(input:focus, textarea:focus)) .bawah { display: none; } }
	/* Di bawah kepala halaman, supaya tombol kembali dan menu tetap bisa ditekan. */
	.tempat-toast { position: fixed; z-index: 60; top: calc(76px + env(safe-area-inset-top)); left: 12px; right: 12px; display: flex; justify-content: center; pointer-events: none; }
	.toast { pointer-events: auto; width: 100%; max-width: 420px; display: flex; background: var(--tinta); color: #fff; border: 2px solid var(--kuning); border-radius: 16px; font-size: 14px; }
	.toast button { background: none; border: 0; color: inherit; font-size: inherit; text-align: left; } .toast button:first-child { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; padding: 12px 0 12px 16px; } .toast .tutup { flex: none; width: 48px; display: grid; place-items: center; }
	.toast span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	@media (min-width: 900px) { .atas { display: flex; } .bawah { display: none; } .isi { padding-bottom: 0; } .app.panel { height: 100dvh; overflow: hidden; } .panel > .isi { min-height: 0; overflow-y: auto; } .tempat-toast { justify-content: flex-end; top: 88px; right: 24px; } }
</style>
