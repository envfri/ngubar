DROP INDEX "places_name_trgm";--> statement-breakpoint
ALTER TABLE "places" ADD COLUMN "tz" text DEFAULT 'WIB' NOT NULL;--> statement-breakpoint
CREATE INDEX "places_cari_trgm" ON "places" USING gin (("name" || ' ' || "area" || ' ' || "city" || ' ' || "address") gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "places_kota_ix" ON "places" USING btree ("city","area");