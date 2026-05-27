CREATE TYPE "public"."idempotency_status" AS ENUM('processing', 'completed', 'failed');
CREATE TYPE "public"."outbox_status" AS ENUM('pending', 'published', 'failed');

CREATE TABLE "sites" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"emission_limit" numeric(20, 6) NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"total_emissions_to_date" numeric(20, 6) DEFAULT '0' NOT NULL,
	"version" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sites_emission_limit_positive" CHECK ("emission_limit" > 0)
);

CREATE TABLE "measurements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"site_id" uuid NOT NULL,
	"source_reading_id" text NOT NULL,
	"methane_ppm" numeric(20, 6) NOT NULL,
	"recorded_at" timestamp with time zone NOT NULL,
	"ingest_batch_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "measurements_methane_ppm_nonnegative" CHECK ("methane_ppm" >= 0)
);

CREATE TABLE "ingest_idempotency" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"idempotency_key" text NOT NULL,
	"site_id" uuid NOT NULL,
	"request_hash" text NOT NULL,
	"status" "idempotency_status" DEFAULT 'processing' NOT NULL,
	"response_body" jsonb,
	"ingest_batch_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);

CREATE TABLE "outbox_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_type" text NOT NULL,
	"aggregate_id" uuid NOT NULL,
	"payload" jsonb NOT NULL,
	"status" "outbox_status" DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"published_at" timestamp with time zone
);

ALTER TABLE "measurements" ADD CONSTRAINT "measurements_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "ingest_idempotency" ADD CONSTRAINT "ingest_idempotency_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE restrict ON UPDATE no action;

CREATE UNIQUE INDEX "measurements_site_source_reading_uidx" ON "measurements" USING btree ("site_id","source_reading_id");
CREATE INDEX "measurements_site_id_idx" ON "measurements" USING btree ("site_id");
CREATE INDEX "measurements_recorded_at_idx" ON "measurements" USING btree ("recorded_at");
CREATE UNIQUE INDEX "ingest_idempotency_site_key_uidx" ON "ingest_idempotency" USING btree ("site_id","idempotency_key");
CREATE INDEX "ingest_idempotency_expires_at_idx" ON "ingest_idempotency" USING btree ("expires_at");
CREATE INDEX "outbox_events_status_idx" ON "outbox_events" USING btree ("status");
