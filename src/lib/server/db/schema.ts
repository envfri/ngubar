import { sql } from 'drizzle-orm';
import {
	bigserial, boolean, customType, date, doublePrecision, index, integer, jsonb, pgTable,
	primaryKey, text, timestamp, uniqueIndex, uuid
} from 'drizzle-orm/pg-core';
import type { Zona } from '../../shared/time.ts';

const geography = customType<{ data: string }>({ dataType: () => 'geography(Point,4326)' });
const at = (name: string) => timestamp(name, { withTimezone: true });
const now = (name: string) => at(name).notNull().defaultNow();

export const users = pgTable('users', {
	id: uuid('id').primaryKey().defaultRandom(),
	fullName: text('full_name').notNull(),
	email: text('email'),
	emailVerified: boolean('email_verified').notNull().default(false),
	birthDate: date('birth_date'),
	phone: text('phone'),
	gender: text('gender').$type<Gender | null>(),
	bio: text('bio').notNull().default(''),
	city: text('city').notNull().default(''),
	avatarKey: text('avatar_key'),
	role: text('role').$type<Role>().notNull().default('user'),
	status: text('status').$type<UserStatus>().notNull().default('active'),
	restrictedUntil: at('restricted_until'),
	statusReason: text('status_reason'),
	hidden: boolean('hidden').notNull().default(false),
	/** Username LinkedIn yang diisi sendiri, lalu dicek manual oleh admin. */
	linkedin: text('linkedin'),
	linkedinCek: text('linkedin_cek').$type<LinkedinCek>(),
	/** Nama saat dikirim, untuk mengenali kiriman ulang yang tidak diperbaiki. */
	linkedinNama: text('linkedin_nama'),
	linkedinAlasan: text('linkedin_alasan'),
	linkedinAt: at('linkedin_at'),
	linkedinTolak: integer('linkedin_tolak').notNull().default(0),
	pushOn: boolean('push_on').notNull().default(true),
	emailOn: boolean('email_on').notNull().default(true),
	/** Alasan email ke alamat ini mental. Bila terisi, email tidak dikirim lagi. */
	emailMental: text('email_mental'),
	totpSecret: text('totp_secret'),
	totpLastStep: integer('totp_last_step').notNull().default(0),
	onboardedAt: at('onboarded_at'),
	createdAt: now('created_at'),
	lastSeenAt: now('last_seen_at')
}, (t) => [
	uniqueIndex('users_linkedin_uq').on(t.linkedin).where(sql`${t.linkedinCek} <> 'ditolak'`),
	uniqueIndex('users_email_uq').on(sql`lower(${t.email})`),
	index('users_name_trgm').using('gin', sql`${t.fullName} gin_trgm_ops`)
]);

/** Login lokal. Terpisah dari `users` supaya hash-nya tidak pernah ikut terbaca bersama data pengguna. */
export const passwords = pgTable('passwords', {
	userId: uuid('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
	hash: text('hash').notNull(),
	mustChange: boolean('must_change').notNull().default(true),
	updatedAt: now('updated_at')
});

export const identities = pgTable('identities', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
	provider: text('provider').$type<Provider>().notNull(),
	subject: text('subject').notNull(),
	email: text('email'),
	emailVerified: boolean('email_verified').notNull().default(false),
	name: text('name').notNull(),
	picture: text('picture'),
	linkedAt: now('linked_at')
}, (t) => [
	uniqueIndex('identities_subject_uq').on(t.provider, t.subject),
	uniqueIndex('identities_user_provider_uq').on(t.userId, t.provider)
]);

export const sessions = pgTable('sessions', {
	id: text('id').primaryKey(),
	userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
	userAgent: text('user_agent'),
	totpAt: at('totp_at'),
	createdAt: now('created_at'),
	expiresAt: at('expires_at').notNull()
}, (t) => [index('sessions_user_ix').on(t.userId)]);

// Email/nomor yang ditolak, disimpan sebagai HMAC sehingga tidak bisa dibaca balik.
export const denylist = pgTable('denylist', {
	hash: text('hash').primaryKey(),
	reason: text('reason').notNull(),
	until: at('until'),
	createdAt: now('created_at')
});

export const places = pgTable('places', {
	id: uuid('id').primaryKey().defaultRandom(),
	name: text('name').notNull(),
	address: text('address').notNull().default(''),
	area: text('area').notNull().default(''),
	city: text('city').notNull().default(''),
	lat: doublePrecision('lat').notNull(),
	lng: doublePrecision('lng').notNull(),
	/** Zona waktu kafe. Jam ajakan memakai zona ini. */
	tz: text('tz').$type<Zona>().notNull().default('WIB'),
	geog: geography('geog').generatedAlwaysAs(sql`(ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography)`),
	source: text('source').notNull().default('manual'),
	sourceId: text('source_id'),
	status: text('status').$type<'active' | 'pending' | 'blocked'>().notNull().default('active'),
	partner: boolean('partner').notNull().default(false),
	suggestedBy: uuid('suggested_by').references(() => users.id, { onDelete: 'set null' }),
	createdAt: now('created_at')
}, (t) => [
	uniqueIndex('places_source_uq').on(t.source, t.sourceId),
	index('places_geog_ix').using('gist', t.geog),
	// Harus sama persis dengan TEKS_CARI di places.ts supaya indeksnya terpakai.
	index('places_cari_trgm').using('gin', sql`(${t.name} || ' ' || ${t.area} || ' ' || ${t.city} || ' ' || ${t.address}) gin_trgm_ops`),
	index('places_kota_ix').on(t.city, t.area)
]);

export const categories = pgTable('categories', {
	id: text('id').primaryKey(),
	name: text('name').notNull(),
	tagline: text('tagline').notNull().default(''),
	status: text('status').$type<'active' | 'draft' | 'off'>().notNull().default('draft'),
	minAge: integer('min_age').notNull().default(18),
	maxGuests: integer('max_guests'),
	maxHours: integer('max_hours'),
	earliest: text('earliest'),
	latest: text('latest'),
	sort: integer('sort').notNull().default(0)
});

export const invitations = pgTable('invitations', {
	id: uuid('id').primaryKey().defaultRandom(),
	code: text('code').notNull().unique(),
	hostId: uuid('host_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
	categoryId: text('category_id').notNull().references(() => categories.id),
	placeId: uuid('place_id').notNull().references(() => places.id),
	startsAt: at('starts_at').notNull(),
	endsAt: at('ends_at').notNull(),
	audience: text('audience').$type<Audience>().notNull().default('bebas'),
	guests: integer('guests').notNull().default(1),
	description: text('description').notNull().default(''),
	tag: text('tag').notNull().default('santai'),
	needsApproval: boolean('needs_approval').notNull().default(false),
	repeatWeekly: boolean('repeat_weekly').notNull().default(false),
	status: text('status').$type<InvitationStatus>().notNull().default('open'),
	statusReason: text('status_reason'),
	confirmSentAt: at('confirm_sent_at'),
	reminderSentAt: at('reminder_sent_at'),
	/** Kapan pelanggan area dikabari, dan kapan peserta ditanya sudah pulang aman. */
	alertedAt: at('alerted_at'),
	safeAskedAt: at('safe_asked_at'),
	createdAt: now('created_at')
}, (t) => [
	index('invitations_open_ix').on(t.status, t.startsAt),
	index('invitations_host_ix').on(t.hostId, t.startsAt)
]);

export const participants = pgTable('participants', {
	invitationId: uuid('invitation_id').notNull().references(() => invitations.id, { onDelete: 'cascade' }),
	userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
	isHost: boolean('is_host').notNull().default(false),
	status: text('status').$type<ParticipantStatus>().notNull(),
	confirmedAt: at('confirmed_at'),
	arrivedAt: at('arrived_at'),
	attendance: text('attendance').$type<'unknown' | 'present' | 'absent'>().notNull().default('unknown'),
	lastReadId: integer('last_read_id').notNull().default(0),
	/** Pernah benar-benar masuk ajakan, bukan hanya meminta atau antre. Menentukan bobot laporan. */
	everJoined: boolean('ever_joined').notNull().default(false),
	/** Daftar tunggu: tempat dipesankan untuk orang ini sampai waktu tersebut. */
	offeredUntil: at('offered_until'),
	safe: text('safe').$type<'ok' | 'help'>(),
	safeAt: at('safe_at'),
	safeNote: text('safe_note'),
	safeHandledAt: at('safe_handled_at'),
	createdAt: now('created_at')
}, (t) => [
	primaryKey({ columns: [t.invitationId, t.userId] }),
	index('participants_user_ix').on(t.userId, t.status)
]);

// Siapa melaporkan siapa datang atau tidak, setelah ajakan selesai.
export const attendanceVotes = pgTable('attendance_votes', {
	invitationId: uuid('invitation_id').notNull().references(() => invitations.id, { onDelete: 'cascade' }),
	voterId: uuid('voter_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
	targetId: uuid('target_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
	present: boolean('present').notNull(),
	createdAt: now('created_at')
}, (t) => [primaryKey({ columns: [t.invitationId, t.voterId, t.targetId] })]);

export const messages = pgTable('messages', {
	id: bigserial('id', { mode: 'number' }).primaryKey(),
	invitationId: uuid('invitation_id').notNull().references(() => invitations.id, { onDelete: 'cascade' }),
	userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
	kind: text('kind').$type<MessageKind>().notNull().default('text'),
	body: text('body').notNull().default(''),
	fileKey: text('file_key'),
	flags: text('flags').array().notNull().default(sql`'{}'::text[]`),
	createdAt: now('created_at')
}, (t) => [index('messages_invitation_ix').on(t.invitationId, t.id)]);

export const heldMessages = pgTable('held_messages', {
	id: bigserial('id', { mode: 'number' }).primaryKey(),
	invitationId: uuid('invitation_id').notNull().references(() => invitations.id, { onDelete: 'cascade' }),
	userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
	reasons: text('reasons').array().notNull(),
	excerpt: text('excerpt').notNull(),
	sentAnyway: boolean('sent_anyway').notNull().default(false),
	createdAt: now('created_at')
});

export const files = pgTable('files', {
	key: text('key').primaryKey(),
	kind: text('kind').$type<'avatar' | 'chat' | 'tempat'>().notNull(),
	driver: text('driver').$type<'local' | 'r2'>().notNull(),
	ownerId: uuid('owner_id').references(() => users.id, { onDelete: 'set null' }),
	invitationId: uuid('invitation_id').references(() => invitations.id, { onDelete: 'set null' }),
	contentType: text('content_type').notNull(),
	bytes: integer('bytes').notNull(),
	createdAt: now('created_at')
}, (t) => [index('files_kind_ix').on(t.kind, t.createdAt), index('files_driver_ix').on(t.driver)]);

// Foto kafe dari pengguna atau admin. Ikut terhapus bila berkas atau pemiliknya dihapus.
export const placePhotos = pgTable('place_photos', {
	id: bigserial('id', { mode: 'number' }).primaryKey(),
	placeId: uuid('place_id').notNull().references(() => places.id, { onDelete: 'cascade' }),
	fileKey: text('file_key').notNull().unique().references(() => files.key, { onDelete: 'cascade' }),
	byId: uuid('by_id').references(() => users.id, { onDelete: 'set null' }),
	status: text('status').$type<'pending' | 'approved'>().notNull().default('pending'),
	createdAt: now('created_at')
}, (t) => [index('place_photos_place_ix').on(t.placeId, t.status), index('place_photos_status_ix').on(t.status)]);

// "Kabari aku": kecamatan yang ingin dipantau. Hanya nama area, bukan lokasi pengguna.
export const areaAlerts = pgTable('area_alerts', {
	userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
	area: text('area').notNull(),
	city: text('city').notNull(),
	createdAt: now('created_at')
}, (t) => [primaryKey({ columns: [t.userId, t.city, t.area] }), index('area_alerts_area_ix').on(t.city, t.area)]);

// Penghitung pemakaian layanan luar, misalnya "google-foto:2027-01".
export const emailLog = pgTable('email_log', {
	id: bigserial('id', { mode: 'number' }).primaryKey(),
	userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
	type: text('type').notNull(),
	status: text('status').$type<'terkirim' | 'gagal' | 'mental'>().notNull(),
	messageId: text('message_id'),
	detail: text('detail'),
	createdAt: now('created_at')
}, (t) => [index('email_log_user_ix').on(t.userId, t.messageId), index('email_log_at_ix').on(t.createdAt)]);

export const counters = pgTable('counters', { key: text('key').primaryKey(), n: integer('n').notNull().default(0) });

export const blocks = pgTable('blocks', {
	blockerId: uuid('blocker_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
	blockedId: uuid('blocked_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
	createdAt: now('created_at')
}, (t) => [primaryKey({ columns: [t.blockerId, t.blockedId] })]);

export const reports = pgTable('reports', {
	id: bigserial('id', { mode: 'number' }).primaryKey(),
	reporterId: uuid('reporter_id').references(() => users.id, { onDelete: 'set null' }),
	reportedId: uuid('reported_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
	invitationId: uuid('invitation_id').references(() => invitations.id, { onDelete: 'set null' }),
	category: text('category').notNull(),
	detail: text('detail').notNull().default(''),
	severe: boolean('severe').notNull().default(false),
	status: text('status').$type<'open' | 'actioned' | 'dismissed'>().notNull().default('open'),
	resolution: text('resolution'),
	handledBy: uuid('handled_by').references(() => users.id, { onDelete: 'set null' }),
	handledAt: at('handled_at'),
	createdAt: now('created_at')
}, (t) => [index('reports_status_ix').on(t.status, t.createdAt), index('reports_reported_ix').on(t.reportedId)]);

export const sanctions = pgTable('sanctions', {
	id: bigserial('id', { mode: 'number' }).primaryKey(),
	userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
	kind: text('kind').$type<'warning' | 'restrict' | 'suspend' | 'close' | 'restore'>().notNull(),
	reason: text('reason').notNull().default(''),
	until: at('until'),
	byId: uuid('by_id').references(() => users.id, { onDelete: 'set null' }),
	createdAt: now('created_at')
}, (t) => [index('sanctions_user_ix').on(t.userId)]);

export const notifications = pgTable('notifications', {
	id: bigserial('id', { mode: 'number' }).primaryKey(),
	userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
	type: text('type').notNull(),
	title: text('title').notNull(),
	body: text('body').notNull(),
	url: text('url').notNull().default('/'),
	readAt: at('read_at'),
	createdAt: now('created_at')
}, (t) => [index('notifications_user_ix').on(t.userId, t.createdAt)]);

export const pushSubs = pgTable('push_subs', {
	endpoint: text('endpoint').primaryKey(),
	userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
	p256dh: text('p256dh').notNull(),
	auth: text('auth').notNull(),
	createdAt: now('created_at')
}, (t) => [index('push_subs_user_ix').on(t.userId)]);

export const configVersions = pgTable('config_versions', {
	id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
	data: jsonb('data').notNull(),
	note: text('note').notNull().default(''),
	byId: uuid('by_id').references(() => users.id, { onDelete: 'set null' }),
	createdAt: now('created_at')
});

export const secrets = pgTable('secrets', {
	key: text('key').primaryKey(),
	value: text('value').notNull(),
	updatedAt: now('updated_at')
});

export const templates = pgTable('templates', {
	type: text('type').primaryKey(),
	title: text('title').notNull(),
	body: text('body').notNull(),
	updatedAt: now('updated_at')
});

export const legalDocs = pgTable('legal_docs', {
	slug: text('slug').notNull(),
	version: integer('version').notNull(),
	title: text('title').notNull(),
	body: text('body').notNull(),
	// versi terakhir yang wajib disetujui ulang; perubahan kecil tidak menaikkan angka ini
	consentVersion: integer('consent_version').notNull(),
	byId: uuid('by_id').references(() => users.id, { onDelete: 'set null' }),
	createdAt: now('created_at')
}, (t) => [primaryKey({ columns: [t.slug, t.version] })]);

export const consents = pgTable('consents', {
	userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
	slug: text('slug').notNull(),
	version: integer('version').notNull(),
	at: now('at')
}, (t) => [primaryKey({ columns: [t.userId, t.slug, t.version] })]);

export const auditLog = pgTable('audit_log', {
	id: bigserial('id', { mode: 'number' }).primaryKey(),
	actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
	action: text('action').notNull(),
	target: text('target').notNull().default(''),
	detail: jsonb('detail').notNull().default({}),
	createdAt: now('created_at')
}, (t) => [index('audit_log_at_ix').on(t.createdAt)]);

export type Gender = 'cewek' | 'cowok';
export type Audience = 'bebas' | Gender;
export type Role = 'user' | 'moderator' | 'content' | 'owner';
export type UserStatus = 'active' | 'restricted' | 'suspended' | 'closed';
export type LinkedinCek = 'tunggu' | 'disetujui' | 'ditolak';
export type Provider = 'google';
export type InvitationStatus = 'open' | 'cancelled' | 'completed' | 'removed';
export type ParticipantStatus = 'pending' | 'joined' | 'rejected' | 'left' | 'removed' | 'waiting';
export type MessageKind = 'text' | 'photo' | 'quick' | 'system';
export type User = typeof users.$inferSelect;
export type Invitation = typeof invitations.$inferSelect;
export type Place = typeof places.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Identity = typeof identities.$inferSelect;
