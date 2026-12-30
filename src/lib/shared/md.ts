const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const inline = (s: string) =>
	esc(s)
		.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
		.replace(/\[([^\]]+)\]\(((?:https:\/\/|\/|mailto:)[^)\s]+)\)/g, '<a href="$2">$1</a>');

/** Markdown secukupnya untuk dokumen legal: judul, daftar, tebal, tautan. Semua teks di-escape dulu. */
export function markdown(src: string): string {
	const out: string[] = [];
	let list: 'ul' | 'ol' | null = null;
	let para: string[] = [];
	const flush = () => { if (para.length) { out.push(`<p>${para.map(inline).join(' ')}</p>`); para = []; } };
	const close = () => { if (list) { out.push(`</${list}>`); list = null; } };
	for (const raw of src.replace(/\r/g, '').split('\n')) {
		const l = raw.trim();
		const h = /^(#{1,3})\s+(.*)/.exec(l), u = /^[-*]\s+(.*)/.exec(l), o = /^\d+\.\s+(.*)/.exec(l);
		if (h) { flush(); close(); const n = h[1].length + 1; out.push(`<h${n}>${inline(h[2])}</h${n}>`); }
		else if (u || o) {
			flush();
			const t = u ? 'ul' : 'ol';
			if (list !== t) { close(); out.push(`<${t}>`); list = t; }
			out.push(`<li>${inline((u ?? o)![1])}</li>`);
		} else if (!l) { flush(); close(); }
		else { close(); para.push(l); }
	}
	flush(); close();
	return out.join('\n');
}
