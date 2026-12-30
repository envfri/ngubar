/** Kecilkan foto di HP dulu supaya hemat kuota. Server tetap merapikan dan membuang data lokasi. */
export async function kecilkan(f: File): Promise<Blob> {
	try {
		const b = await createImageBitmap(f, { imageOrientation: 'from-image' }), k = Math.min(1, 1280 / Math.max(b.width, b.height)), c = document.createElement('canvas');
		c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height);
		return await new Promise((ok, no) => c.toBlob((x) => (x ? ok(x) : no()), 'image/jpeg', 0.82));
	} catch { return f; }
}
