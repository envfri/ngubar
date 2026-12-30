CREATE TABLE "area_alerts" (
	"user_id" uuid NOT NULL,
	"area" text NOT NULL,
	"city" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "area_alerts_user_id_city_area_pk" PRIMARY KEY("user_id","city","area")
);
--> statement-breakpoint
ALTER TABLE "invitations" ADD COLUMN "alerted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "invitations" ADD COLUMN "safe_asked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "participants" ADD COLUMN "ever_joined" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "participants" ADD COLUMN "offered_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "participants" ADD COLUMN "safe" text;--> statement-breakpoint
ALTER TABLE "participants" ADD COLUMN "safe_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "participants" ADD COLUMN "safe_note" text;--> statement-breakpoint
ALTER TABLE "participants" ADD COLUMN "safe_handled_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "area_alerts" ADD CONSTRAINT "area_alerts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "area_alerts_area_ix" ON "area_alerts" USING btree ("city","area");
--> statement-breakpoint
UPDATE "participants" SET "ever_joined" = true WHERE "status" IN ('joined', 'left', 'removed');