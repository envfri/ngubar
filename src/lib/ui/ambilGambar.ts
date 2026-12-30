/** Ambil gambar Story dan Post dari server, simpan selama halaman terbuka, dan ulangi bila gagal. */
export function ambilGambar(alamat: (u: 'story' | 'post') => [url: string, nama: string]) {
	const ada = new Map<string, Promise<File>>();
	const ambil = (u: 'story' | 'post') => {
		let p = ada.get(u);
		if (!p) {
			const [url, nama] = alamat(u);
			p = fetch(url).then(async (r) => { if (!r.ok) throw new Error('Gambar gagal dibuat'); return new File([await r.blob()], nama, { type: 'image/png' }); });
			p.catch(() => ada.delete(u)); ada.set(u, p);
		}
		return p;
	};
	return { ambil, siapkan: () => { ambil('story').catch(() => {}); ambil('post').catch(() => {}); } };
}
