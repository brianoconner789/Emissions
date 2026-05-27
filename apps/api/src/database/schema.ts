import {
  pgTable,
  uuid,
  text,
  jsonb,
  numeric,
  integer,
  timestamp,
  uniqueIndex,
  index,
  pgEnum,
} from "drizzle-orm/pg-core";

export const idempotencyStatusEnum = pgEnum("idempotency_status", [
  "processing",
  "completed",
  "failed",
]);

export const outboxStatusEnum = pgEnum("outbox_status", [
  "pending",
  "published",
  "failed",
]);

export const sites = pgTable("sites", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  emissionLimit: numeric("emission_limit", { precision: 20, scale: 6 })
    .notNull(),
  metadata: jsonb("metadata").notNull().default({}),
  totalEmissionsToDate: numeric("total_emissions_to_date", {
    precision: 20,
    scale: 6,
  })
    .notNull()
    .default("0"),
  version: integer("version").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const measurements = pgTable(
  "measurements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    siteId: uuid("site_id")
      .notNull()
      .references(() => sites.id, { onDelete: "restrict" }),
    sourceReadingId: text("source_reading_id").notNull(),
    methanePpm: numeric("methane_ppm", { precision: 20, scale: 6 }).notNull(),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull(),
    ingestBatchId: uuid("ingest_batch_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("measurements_site_source_reading_uidx").on(
      table.siteId,
      table.sourceReadingId,
    ),
    index("measurements_site_id_idx").on(table.siteId),
    index("measurements_recorded_at_idx").on(table.recordedAt),
  ],
);

export const ingestIdempotency = pgTable(
  "ingest_idempotency",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    idempotencyKey: text("idempotency_key").notNull(),
    siteId: uuid("site_id")
      .notNull()
      .references(() => sites.id, { onDelete: "restrict" }),
    requestHash: text("request_hash").notNull(),
    status: idempotencyStatusEnum("status").notNull().default("processing"),
    responseBody: jsonb("response_body"),
    ingestBatchId: uuid("ingest_batch_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    uniqueIndex("ingest_idempotency_site_key_uidx").on(
      table.siteId,
      table.idempotencyKey,
    ),
    index("ingest_idempotency_expires_at_idx").on(table.expiresAt),
  ],
);

export const outboxEvents = pgTable(
  "outbox_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventType: text("event_type").notNull(),
    aggregateId: uuid("aggregate_id").notNull(),
    payload: jsonb("payload").notNull(),
    status: outboxStatusEnum("status").notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
  },
  (table) => [index("outbox_events_status_idx").on(table.status)],
);
