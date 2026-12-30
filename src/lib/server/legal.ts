import { and, eq, sql } from 'drizzle-orm';
import { getConfig } from './config.ts';
import { db, t } from './db/index.ts';
import { isLegal, LEGAL, type LegalSlug } from './legal-default.ts';

export { isLegal, LEGAL, type LegalSlug };
export type Doc = typeof t.legalDocs.$inferSelect;
let cache: { at: number; docs: Doc[] } | null = null;
export async function currentDocs(): Promise<Doc[]> {
	if (cache && Date.now() - cache.at < 10000) return cache.docs;
	const docs = await db.selectDistinctOn([t.legalDocs.slug]).from(t.legalDocs).orderBy(t.legalDocs.slug, sql`${t.legalDocs.version} desc`);
	cache = { at: Date.now(), docs };
	return docs;
}
/** Naskah yang perubahan terakhirnya hanya penjelasan kecil, sehingga pengguna versi sebelumnya tidak perlu menyetujui lagi. */
const KECIL = new Set<string>(['privasi']);
export async function ensureLegal() {
	await db.insert(t.legalDocs).values(Object.entries(LEGAL).map(([slug, d]) => ({ slug, version: 1, title: d.title, body: d.body, consentVersion: 1 }))).onConflictDoNothing();
	// Naskah bawaan yang belum pernah diubah admin ikut diperbarui, dan pengguna diminta menyetujui lagi. Naskah yang sudah disunting tidak disentuh.
	for (const d of await db.selectDistinctOn([t.legalDocs.slug]).from(t.legalDocs).orderBy(t.legalDocs.slug, sql`${t.legalDocs.version} desc`)) {
		if (!isLegal(d.slug) || d.byId || LEGAL[d.slug].body === d.body) continue;
		await db.insert(t.legalDocs).values({ slug: d.slug, version: d.version + 1, title: LEGAL[d.slug].title, body: LEGAL[d.slug].body, consentVersion: d.version > 1 && KECIL.has(d.slug) ? d.consentVersion : d.version + 1 }).onConflictDoNothing();
	}
	cache = null;
	await db.insert(t.categories).values([
		{ id: 'ngopi', name: 'Ngopi Bareng', tagline: 'Satu kafe, satu jam, ngobrol santai.', status: 'active', sort: 1 },
		{ id: 'trip', name: 'Ngumpul Bareng Trip', tagline: 'Jalan bareng, patungan jelas.', status: 'draft', sort: 2 },
		{ id: 'bar', name: 'Ngumpul Bareng Bar', tagline: 'Khusus 21 tahun ke atas.', status: 'draft', minAge: 21, sort: 3 }
	]).onConflictDoNothing();
}
export async function saveDoc(slug: LegalSlug, title: string, body: string, mustConsent: boolean, byId: string) {
	const [cur] = await db.select().from(t.legalDocs).where(eq(t.legalDocs.slug, slug)).orderBy(sql`version desc`).limit(1);
	const version = (cur?.version ?? 0) + 1;
	await db.insert(t.legalDocs).values({ slug, version, title, body, byId, consentVersion: mustConsent ? version : (cur?.consentVersion ?? version) });
	cache = null;
	return version;
}
export async function fill(body: string): Promise<string> {
	const c = await getConfig();
	const v: Record<string, string> = {
		situs: c.site.name, usia: String(c.account.minAge), hari_foto: String(c.storage.photoDays),
		pengendali: c.site.controllerName || '[NAMA PENGENDALI DATA BELUM DIISI]', kontak: c.site.contactEmail || '[EMAIL KONTAK BELUM DIISI]'
	};
	return body.replace(/\{\{(\w+)\}\}/g, (m, k) => v[k] ?? m);
}
/** Dokumen yang belum disetujui pengguna pada versi yang wajib. */
export async function pendingConsents(userId: string): Promise<Doc[]> {
	const need = (await currentDocs()).filter((d) => isLegal(d.slug) && LEGAL[d.slug].consent);
	const have = await db.select().from(t.consents).where(and(eq(t.consents.userId, userId)));
	return need.filter((d) => !have.some((h) => h.slug === d.slug && h.version >= d.consentVersion));
}
export async function consentAll(userId: string) {
	const need = (await currentDocs()).filter((d) => isLegal(d.slug) && LEGAL[d.slug].consent);
	await db.insert(t.consents).values(need.map((d) => ({ userId, slug: d.slug, version: d.version }))).onConflictDoNothing();
}
