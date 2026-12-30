<script lang="ts" module>
	const P = {
		cangkir: '<path d="M5 9h11v5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V9z"/><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8 3v3M12 3v3"/>',
		cari: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>', jam: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>',
		orang: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>', pin: '<path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z"/><circle cx="12" cy="11" r="2"/>',
		perisai: '<path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3z"/><path d="M9 12l2 2 4-4"/>', awas: '<path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3z"/><path d="M12 8v5M12 16v.5"/>',
		bagi: '<path d="M12 15V4M8 8l4-4 4 4"/><path d="M5 12v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>', kembali: '<path d="M15 5l-7 7 7 7"/>', tutup: '<path d="M6 6l12 12M18 6L6 18"/>',
		bendera: '<path d="M6 21V4M6 5h11l-2 4 2 4H6"/>', peta: '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/>', kalender: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>',
		tambah: '<path d="M12 5v14M5 12h14"/>', chat: '<path d="M4 5h16v11H9l-5 4V5z"/>', kamera: '<rect x="3" y="6" width="18" height="14" rx="3"/><circle cx="12" cy="13" r="3.5"/><path d="M8 6l1.5-2.5h5L16 6"/>',
		kirim: '<path d="M4 12l16-8-6 16-3-7-7-1z"/>', lonceng: '<path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4l2-2z"/><path d="M10 21h4"/>', tautan: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
		unduh: '<path d="M12 4v11M8 11l4 4 4-4"/><path d="M5 19h14"/>', centang: '<path d="M5 12l5 5 9-10"/>', roda: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
		bidik: '<circle cx="12" cy="12" r="6"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>', daftar: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>', petir: '<path d="M13 3L5 14h6l-1 7 8-11h-6l1-7z"/>', ulang: '<path d="M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5"/><path d="M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5"/>',
		blokir: '<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>', topik: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>'
	} as const;
	export type IconName = keyof typeof P;
</script>
<script lang="ts">
	let { n, s = 20, w = 2.2, fill = 'none' }: { n: IconName; s?: number; w?: number; fill?: string } = $props();
</script>
<svg aria-hidden="true" width={s} height={s} viewBox="0 0 24 24" {fill} stroke="currentColor" stroke-width={w} stroke-linecap="round" stroke-linejoin="round" style="flex:none">{@html P[n]}</svg>
