ALTER TABLE "users" ADD COLUMN "linkedin" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "linkedin_cek" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "linkedin_nama" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "linkedin_alasan" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "linkedin_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "linkedin_tolak" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "users_linkedin_uq" ON "users" USING btree ("linkedin") WHERE "users"."linkedin_cek" <> 'ditolak';