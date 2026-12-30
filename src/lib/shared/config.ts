import { z } from 'zod';

const jamStr = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Jam tidak valid');
const int = (min: number, max: number) => z.coerce.number().int().min(min).max(max);

export const kotaSchema = z.object({
	name: z.string().trim().min(2).max(60),
	lat: z.coerce.number().min(-11.5).max(6.5),
	lng: z.coerce.number().min(94).max(142),
	radiusKm: z.coerce.number().min(1).max(100)
});

const strict = <T extends z.ZodRawShape>(s: T) => z.object(s);
export const configSchema = z.object({
	site: strict({
		name: z.string().trim().min(2).max(40).default('NGUBAR'),
		controllerName: z.string().trim().max(120).default(''),
		contactEmail: z.string().trim().max(120).default(''),
		registrationOpen: z.boolean().default(true)
	}).prefault({}),
	account: strict({
		minAge: int(18, 60).default(18),
		requireLinkedin: z.boolean().default(true),
		linkedinRejects: int(1, 20).default(2),
		nameChangesPerMonth: int(0, 30).default(3),
		localLogin: z.boolean().default(true)
	}).prefault({}),
	invite: strict({
		defaultGuests: int(1, 20).default(1),
		maxGuests: int(1, 20).default(5),
		minMinutes: int(15, 240).default(30),
		maxHours: int(1, 12).default(3),
		earliest: jamStr.default('07:00'),
		latest: jamStr.default('21:00'),
		maxActivePerHost: int(1, 20).default(2),
		maxDaysAhead: int(1, 180).default(30),
		waitlist: z.boolean().default(true),
		waitOfferMinutes: int(5, 720).default(30),
		sameGenderOnly: z.boolean().default(false)
	}).prefault({}),
	safety: strict({
		turnstile: z.boolean().default(true),
		holdMessages: z.boolean().default(true),
		noShowLimit: int(1, 20).default(2),
		noShowWindowDays: int(7, 365).default(60),
		noShowRestrictDays: int(1, 90).default(14),
		autoHideReports: int(1, 20).default(2),
		suspendOnSevere: z.boolean().default(true),
		chatCloseHours: int(1, 168).default(24),
		safeCheck: z.boolean().default(true),
		safeCheckMinutes: int(0, 720).default(60)
	}).prefault({}),
	notify: strict({
		push: z.boolean().default(true),
		email: z.boolean().default(true),
		reminderHours: int(1, 24).default(2),
		confirmHours: int(3, 72).default(24),
		areaAlerts: z.boolean().default(true),
		areaPerDay: int(1, 20).default(3),
		emailFromName: z.string().trim().max(60).default('NGUBAR'),
		emailFrom: z.string().trim().toLowerCase().max(120).refine((s) => s === '' || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s), 'Tulis alamat email, contoh: no-reply@ngubar.id').default('no-reply@ngubar.id')
	}).prefault({}),
	map: strict({
		styleUrl: z.string().trim()
			.refine((u) => u.startsWith('/') || u.startsWith('https://tiles.openfreemap.org/'), 'Gunakan tiles.openfreemap.org atau berkas di server sendiri')
			.default('https://tiles.openfreemap.org/styles/positron'),
		defaultRadiusKm: int(1, 50).default(5),
		allowSuggestions: z.boolean().default(true),
		allowPhotos: z.boolean().default(false),
		googlePhotos: z.boolean().default(true),
		googleMonthlyLimit: int(0, 1000000).default(9000),
		nationwide: z.boolean().default(true),
		cities: z.array(kotaSchema).min(1).max(30)
			.default([{ name: 'Jakarta Selatan', lat: -6.2441, lng: 106.8229, radiusKm: 13 }])
	}).prefault({}),
	storage: strict({
		driver: z.enum(['local', 'r2']).default('local'),
		photoDays: int(1, 90).default(7)
	}).prefault({}),
	share: strict({
		photoFrame: z.boolean().default(true),
		caption: z.string().trim().min(2).max(30).default('Ngopi bareng'),
		hashtag: z.string().trim().max(80).regex(/^(#[\p{L}\p{N}_]+( #[\p{L}\p{N}_]+)*)?$/u, 'Tulis seperti #NgopiBareng #Ngubar').default('#NgopiBareng')
	}).prefault({}),
	seo: strict({
		index: z.boolean().default(true),
		title: z.string().trim().min(10).max(60).default('Cari teman ngopi bareng di kafe dekatmu'),
		description: z.string().trim().min(50).max(160).default('Lihat siapa yang lagi buka ajakan ngopi di sekitarmu, gabung satu ketuk, lalu ketemu di kafe. Gratis, non-profit, dan bukan aplikasi kencan.'),
		// Boleh ditempel utuh: <meta name="google-site-verification" content="..." />
		googleVerification: z.string().trim().transform((s) => s.match(/content=["']([^"']+)/)?.[1] ?? s).pipe(z.string().max(100).regex(/^[\w-]*$/, 'Tempel kode dari Google Search Console')).default('')
	}).prefault({}),
	donation: strict({
		enabled: z.boolean().default(false),
		url: z.string().trim().max(300).refine((u) => u === '' || /^https:\/\//.test(u), 'Tautan harus diawali https://').default('')
	}).prefault({})
}).superRefine((c, ctx) => {
	if (c.invite.defaultGuests > c.invite.maxGuests) ctx.addIssue({ code: 'custom', path: ['invite', 'defaultGuests'], message: 'Tamu bawaan tidak boleh melebihi tamu maksimal' });
	if (c.invite.earliest >= c.invite.latest) ctx.addIssue({ code: 'custom', path: ['invite', 'latest'], message: 'Jam selesai paling akhir harus setelah jam mulai paling awal' });
	if (c.notify.confirmHours <= c.notify.reminderHours) ctx.addIssue({ code: 'custom', path: ['notify', 'confirmHours'], message: 'Konfirmasi hadir harus lebih awal dari pengingat' });
});
export type Config = z.infer<typeof configSchema>;
export type Kota = z.infer<typeof kotaSchema>;
export const defaultConfig = (): Config => configSchema.parse({});
