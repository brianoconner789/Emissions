import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { AppModule } from "../src/app.module";
import { DRIZZLE, DrizzleDB } from "../src/database/drizzle.module";
import {
  sites,
  measurements,
  ingestIdempotency,
  outboxEvents,
} from "../src/database/schema";
import { eq, sql } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";

describe("Ingest integration", () => {
  let app: INestApplication;
  let db: DrizzleDB;
  let siteId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalInterceptors(
      new (await import("../src/common/interceptors/response.interceptor"))
        .ResponseInterceptor(),
    );
    app.useGlobalFilters(
      new (await import("../src/common/filters/http-exception.filter"))
        .HttpExceptionFilter(),
    );
    await app.init();

    db = app.get(DRIZZLE);

    await db.delete(outboxEvents);
    await db.delete(measurements);
    await db.delete(ingestIdempotency);
    await db.delete(sites);

    const [site] = await db
      .insert(sites)
      .values({
        name: "Test Site",
        emissionLimit: "1000.000000",
        totalEmissionsToDate: "0",
      })
      .returning();
    siteId = site.id;
  });

  afterAll(async () => {
    await app.close();
  });

  const ingestBody = (readings: { id: string; ppm: number }[]) => ({
    site_id: siteId,
    readings: readings.map((r) => ({
      source_reading_id: r.id,
      methane_ppm: r.ppm,
      recorded_at: new Date().toISOString(),
    })),
  });

  it("replays idempotent requests without double-counting", async () => {
    const key = uuidv4();
    const body = ingestBody([{ id: "r1", ppm: 10 }, { id: "r2", ppm: 20 }]);

    const first = await request(app.getHttpServer())
      .post("/v1/ingest")
      .set("Idempotency-Key", key)
      .send(body)
      .expect(200);

    const second = await request(app.getHttpServer())
      .post("/v1/ingest")
      .set("Idempotency-Key", key)
      .send(body)
      .expect(200);

    expect(first.body.data.total_emissions_to_date).toBe("30.000000");
    expect(second.body.data).toEqual(first.body.data);
    expect(second.body.data.inserted_count).toBe(2);

    const [site] = await db.select().from(sites).where(eq(sites.id, siteId));
    expect(site.totalEmissionsToDate).toBe("30.000000");

    const rows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(measurements)
      .where(eq(measurements.siteId, siteId));
    expect(rows[0].count).toBe(2);
  });

  it("returns 409 on idempotency key reuse with different body", async () => {
    const key = uuidv4();

    await request(app.getHttpServer())
      .post("/v1/ingest")
      .set("Idempotency-Key", key)
      .send(ingestBody([{ id: "conflict-a", ppm: 5 }]))
      .expect(200);

    const res = await request(app.getHttpServer())
      .post("/v1/ingest")
      .set("Idempotency-Key", key)
      .send(ingestBody([{ id: "conflict-b", ppm: 5 }]))
      .expect(409);

    expect(res.body.error.code).toBe("IDEMPOTENCY_CONFLICT");
  });

  it("dedupes per source_reading_id across different idempotency keys", async () => {
    await db
      .update(sites)
      .set({ totalEmissionsToDate: "0" })
      .where(eq(sites.id, siteId));
    await db.delete(measurements).where(eq(measurements.siteId, siteId));
    await db.delete(ingestIdempotency);

    const body = ingestBody([{ id: "dup-reading", ppm: 15 }]);

    await request(app.getHttpServer())
      .post("/v1/ingest")
      .set("Idempotency-Key", uuidv4())
      .send(body)
      .expect(200);

    const second = await request(app.getHttpServer())
      .post("/v1/ingest")
      .set("Idempotency-Key", uuidv4())
      .send(body)
      .expect(200);

    expect(second.body.data.inserted_count).toBe(0);
    expect(second.body.data.skipped_count).toBe(1);

    const [site] = await db.select().from(sites).where(eq(sites.id, siteId));
    expect(site.totalEmissionsToDate).toBe("15.000000");
  });

  it("handles 10 concurrent ingests on the same site", async () => {
    await db
      .update(sites)
      .set({ totalEmissionsToDate: "0" })
      .where(eq(sites.id, siteId));
    await db.delete(measurements).where(eq(measurements.siteId, siteId));
    await db.delete(ingestIdempotency);

    const batches = Array.from({ length: 10 }, (_, i) => ({
      key: uuidv4(),
      body: ingestBody([{ id: `concurrent-${i}`, ppm: i + 1 }]),
    }));

    const responses = await Promise.all(
      batches.map((b) =>
        request(app.getHttpServer())
          .post("/v1/ingest")
          .set("Idempotency-Key", b.key)
          .send(b.body),
      ),
    );

    for (const res of responses) {
      expect(res.status).toBe(200);
    }

    const expectedSum = (10 * 11) / 2;
    const [site] = await db.select().from(sites).where(eq(sites.id, siteId));
    expect(parseFloat(site.totalEmissionsToDate)).toBe(expectedSum);

    const rows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(measurements)
      .where(eq(measurements.siteId, siteId));
    expect(rows[0].count).toBe(10);
  });
});
