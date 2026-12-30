<script lang="ts" module>
	export type Titik = { id: string; lat: number; lng: number; label: string; aria: string; redup?: boolean };
</script>
<script lang="ts">
	import { onMount } from 'svelte';
	import type { Map as M, Marker } from 'maplibre-gl';
	import Icon from './Icon.svelte';
	type P = { lat: number; lng: number };
	let { style, center, zoom = 13, titik = [], pilih = $bindable(null), saya = null, interaktif = true, onketuk, muat = false, padBawah = 0, padAtas = 0 }: {
		style: string; center: P; zoom?: number; titik?: Titik[]; pilih?: string | null; saya?: P | null; interaktif?: boolean; onketuk?: (p: P) => void; muat?: boolean; padBawah?: number; padAtas?: number;
	} = $props();
	let el = $state<HTMLDivElement>()!;
	let map = $state.raw<M | null>(null);
	let lib: typeof import('maplibre-gl');
	let polos = $state(false), siap = $state(false);
	const pins = new Map<string, { m: Marker; b: HTMLButtonElement }>();
	let me: Marker | null = null;

	function warnai(m: M) {
		// Sesuaikan warna peta dengan NGUBAR. Lapisan yang tidak dikenal dibiarkan.
		for (const l of m.getStyle().layers ?? []) {
			try {
				const k = l.id.toLowerCase();
				if (l.type === 'background') m.setPaintProperty(l.id, 'background-color', '#E9EDE4');
				else if (l.type === 'fill' && k.includes('water')) m.setPaintProperty(l.id, 'fill-color', '#C5DCE8');
				else if (l.type === 'fill' && /(park|wood|grass|landcover)/.test(k)) m.setPaintProperty(l.id, 'fill-color', '#CDE3CD');
			} catch { /* biarkan warna aslinya */ }
		}
	}
	onMount(() => {
		let dead = false;
		(async () => {
			const [l, w] = await Promise.all([import('maplibre-gl'), import('maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'), import('maplibre-gl/dist/maplibre-gl.css')]);
			if (dead) return;
			lib = l;
			l.setWorkerUrl(w.default);
			let m: M;
			try {
				m = new l.Map({ container: el, style, center, zoom, interactive: interaktif, attributionControl: false, dragRotate: false, pitchWithRotate: false, locale: { 'Map.Title': 'Peta ajakan' } });
			} catch { polos = true; return; }
			m.touchZoomRotate.disableRotation();
			if (padAtas) m.setPadding({ top: padAtas, bottom: 0, left: 0, right: 0 });
			m.addControl(new l.AttributionControl({ compact: true }), 'bottom-left');
			m.on('styledata', () => warnai(m));
			m.on('error', () => { if (!m.isStyleLoaded()) polos = true; });
			m.on('load', () => { polos = false; siap = true; });
			m.on('click', (e) => onketuk?.({ lat: e.lngLat.lat, lng: e.lngLat.lng }));
			map = m;
		})().catch(() => { polos = true; });
		return () => { dead = true; map?.remove(); };
	});

	$effect(() => {
		if (!map) return;
		const now = new Set(titik.map((t) => t.id));
		for (const [id, p] of pins) if (!now.has(id)) { p.m.remove(); pins.delete(id); }
		// Ajakan di kafe yang sama disusun ke atas supaya pinnya tidak saling menutupi.
		const tumpuk = new Map<string, number>();
		for (const t of titik) {
			const k = `${t.lat},${t.lng}`, ke = tumpuk.get(k) ?? 0;
			tumpuk.set(k, ke + 1);
			let p = pins.get(t.id);
			if (!p) {
				const b = document.createElement('button');
				b.type = 'button'; b.className = 'pin-peta';
				b.innerHTML = '<span class="i"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 9h11v5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V9z"/><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8 3v3M12 3v3"/></svg><span></span></span><i></i>';
				b.addEventListener('click', (e) => { e.stopPropagation(); pilih = t.id; });
				p = { b, m: new lib.Marker({ element: b, anchor: 'bottom' }).setLngLat(t).addTo(map) };
				pins.set(t.id, p);
			}
			p.m.setLngLat(t).setOffset([0, ke * -52]);
			p.b.classList.toggle('susun', ke > 0);
			p.b.querySelector('.i span')!.textContent = t.label;
			p.b.classList.toggle('polos', !t.label);
			p.b.classList.toggle('penuh', !!t.redup);
			p.b.setAttribute('aria-label', t.aria);
		}
	});
	$effect(() => {
		void titik;
		if (!map) return;
		for (const [id, p] of pins) { p.b.setAttribute('aria-pressed', String(id === pilih)); p.b.style.zIndex = id === pilih ? '3' : '1'; }
	});
	let last: string | null = null;
	$effect(() => {
		const t = titik.find((x) => x.id === pilih);
		if (map && t && pilih !== last) {
			const awal = last === null;
			last = pilih;
			if (awal && muat && titik.length > 1) return; // tampilan awal memuat semua pin, jangan langsung bergeser
			 map.easeTo({ center: t, padding: { top: 120, bottom: padBawah, left: 40, right: 40 }, duration: 350 }); }
	});
	// Muat semua pin saat peta siap dan saat isinya berubah, bukan tiap kali data disegarkan.
	const isi = $derived(titik.map((t) => t.id).join());
	let terakhir = '';
	$effect(() => {
		const k = `${isi}|${siap}|${padBawah}`;
		if (!map || !muat || titik.length < 2 || k === terakhir) return;
		terakhir = k;
		const b = new lib.LngLatBounds();
		titik.forEach((t) => b.extend(t));
		map.fitBounds(b, { padding: { top: 170, bottom: padBawah + 30, left: 100, right: 100 }, maxZoom: 14, animate: false });
	});
	$effect(() => {
		if (!map || !saya) return;
		if (!me) { const d = document.createElement('div'); d.className = 'titik-saya'; me = new lib.Marker({ element: d }).setLngLat(saya).addTo(map); }
		me.setLngLat(saya);
	});
	export function kePosisi(p: P, z = 14) { map?.easeTo({ center: p, zoom: z, padding: { top: 100, bottom: padBawah, left: 20, right: 20 } }); }
	export function zum(d: number) { map?.zoomTo(map.getZoom() + d); }
</script>
<div class="wadah" style:--bawah="{Math.max(0, padBawah - 22)}px">
	<div class="peta" bind:this={el}></div>
	{#if polos}<p class="info"><Icon n="awas" s={16} />Gambar peta belum bisa dimuat. Pin dan daftar ajakan tetap bisa dipakai.</p>{/if}
</div>
<style>
	.wadah { position: absolute; inset: 0; background: var(--abu); }
	.peta { position: absolute; inset: 0; }
	.peta :global(.maplibregl-ctrl-bottom-left) { bottom: var(--bawah); }
	.info { position: absolute; left: 50%; top: 42%; transform: translateX(-50%); width: max-content; max-width: 80%; display: flex; gap: 8px; align-items: center; padding: 8px 12px; background: var(--putih); border: 2px dashed #8a968e; border-radius: 12px; font-size: 12.5px; font-weight: 600; }
	:global(.pin-peta) { border: 0; background: none; padding: 0; display: flex; flex-direction: column; align-items: center; font-family: inherit; cursor: pointer; }
	:global(.pin-peta .i) { display: flex; align-items: center; gap: 6px; height: 44px; padding: 0 14px 0 10px; border-radius: 22px; background: var(--kuning); color: var(--tinta); border: var(--b); box-shadow: var(--bayang); font-weight: 800; font-size: 13px; white-space: nowrap; }
	:global(.pin-peta.penuh .i) { background: var(--putih); color: var(--redup); }
	:global(.pin-peta[aria-pressed='true'] .i) { background: var(--tinta); color: var(--kuning); }
	:global(.pin-peta.polos .i) { padding: 0; width: 44px; justify-content: center; gap: 0; }
	:global(.pin-peta.susun i) { visibility: hidden; }
	:global(.pin-peta i) { width: 3px; height: 14px; background: var(--tinta); margin-top: 4px; }
	:global(.titik-saya) { width: 18px; height: 18px; border-radius: 50%; background: #2563eb; border: 3px solid #fff; box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.25); }
</style>
