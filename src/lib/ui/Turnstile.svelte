<script lang="ts">
	import { onMount } from 'svelte';
	let { sitekey }: { sitekey: string | null } = $props();
	let el = $state<HTMLDivElement>()!;
	let gagal = $state(false);
	type T = { render: (el: HTMLElement, o: object) => string; remove: (id: string) => void };
	onMount(() => {
		if (!sitekey) return;
		let id: string | undefined;
		const w = window as unknown as { turnstile?: T };
		const draw = () => { if (w.turnstile && el) id = w.turnstile.render(el, { sitekey, language: 'id', theme: 'light', 'error-callback': () => { gagal = true; } }); };
		if (w.turnstile) draw();
		else {
			const s = document.createElement('script');
			s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
			s.onload = draw; s.onerror = () => { gagal = true; };
			document.head.append(s);
		}
		return () => { if (id) w.turnstile?.remove(id); };
	});
</script>
{#if sitekey}
	<div bind:this={el} style="min-height:65px"></div>
	{#if gagal}<p class="salah">Pemeriksaan anti-robot tidak bisa dimuat. Periksa koneksi atau matikan pemblokir iklan, lalu muat ulang.</p>{/if}
{/if}
