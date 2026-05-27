import { HttpStatus, Inject, Injectable, Logger } from "@nestjs/common";
import { and, eq, sql } from "drizzle-orm";
import Redis from "ioredis";
import { v4 as uuidv4 } from "uuid";
import { IngestResultDto } from "@emissions/shared";
import { DRIZZLE, DrizzleDB } from "../../database/drizzle.module";
import {
  ingestIdempotency,
  measurements,
  outboxEvents,
  sites,
} from "../../database/schema";
import { AppException } from "../../common/errors/app.exception";
import { ObservabilityService } from "../../observability/observability.service";
import { REDIS } from "../../redis/redis.module";
import { IngestBatchCommand } from "./ingest-batch.command";

const IDEMPOTENCY_TTL_HOURS = 24;
const PROCESSING_STALE_MS = 60_000;
const MAX_DEADLOCK_RETRIES = 3;

@Injectable()
export class IngestBatchProcessor {
  private readonly logger = new Logger(IngestBatchProcessor.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
    @Inject(REDIS) private readonly redis: Redis,
    private readonly observability: ObservabilityService,
  ) {}

  async execute(command: IngestBatchCommand): Promise<IngestResultDto> {
    const cached = await this.tryRedisCache(command);
    if (cached) {
      this.observability.recordDuplicateReplay();
      this.logger.log({
        event: "ingest.duplicate_replay",
        source: "redis",
        idempotencyKey: command.idempotencyKey,
      });
      return cached;
    }

    let lastError: unknown;
    for (let attempt = 0; attempt < MAX_DEADLOCK_RETRIES; attempt++) {
      try {
        const result = await this.runTransaction(command);
        await this.cacheInRedis(command, result);
        this.observability.recordBatch(result.inserted_count);
        this.logger.log({
          event: "ingest.completed",
          siteId: command.body.site_id,
          inserted: result.inserted_count,
          skipped: result.skipped_count,
        });
        return result;
      } catch (err) {
        if (this.isDeadlock(err) && attempt < MAX_DEADLOCK_RETRIES - 1) {
          lastError = err;
          continue;
        }
        throw err;
      }
    }
    throw lastError;
  }

  private async runTransaction(
    command: IngestBatchCommand,
  ): Promise<IngestResultDto> {
    return this.db.transaction(async (tx) => {
      const expiresAt = new Date(
        Date.now() + IDEMPOTENCY_TTL_HOURS * 60 * 60 * 1000,
      );

      // Lock site first — consistent lock ordering prevents deadlocks under concurrency
      const [site] = await tx
        .select()
        .from(sites)
        .where(eq(sites.id, command.body.site_id))
        .for("update");

      if (!site) {
        throw new AppException(
          "SITE_NOT_FOUND",
          `Site ${command.body.site_id} not found`,
          HttpStatus.NOT_FOUND,
        );
      }

      const [existing] = await tx
        .select()
        .from(ingestIdempotency)
        .where(
          and(
            eq(ingestIdempotency.siteId, command.body.site_id),
            eq(ingestIdempotency.idempotencyKey, command.idempotencyKey),
          ),
        );

      if (existing) {
        if (existing.requestHash !== command.requestHash) {
          this.observability.recordIdempotencyConflict();
          throw new AppException(
            "IDEMPOTENCY_CONFLICT",
            "Idempotency-Key was already used with a different request body",
            HttpStatus.CONFLICT,
          );
        }

        if (existing.status === "completed" && existing.responseBody) {
          this.observability.recordDuplicateReplay();
          this.logger.log({
            event: "ingest.duplicate_replay",
            source: "database",
            idempotencyKey: command.idempotencyKey,
          });
          return existing.responseBody as IngestResultDto;
        }

        if (existing.status === "processing") {
          const age = Date.now() - existing.createdAt.getTime();
          if (age < PROCESSING_STALE_MS) {
            throw new AppException(
              "INGEST_IN_PROGRESS",
              "A previous ingest with this Idempotency-Key is still processing",
              HttpStatus.CONFLICT,
            );
          }
          await tx
            .update(ingestIdempotency)
            .set({ status: "failed" })
            .where(eq(ingestIdempotency.id, existing.id));
        }
      } else {
        try {
          await tx.insert(ingestIdempotency).values({
            idempotencyKey: command.idempotencyKey,
            siteId: command.body.site_id,
            requestHash: command.requestHash,
            status: "processing",
            expiresAt,
          });
        } catch {
          throw new AppException(
            "INGEST_IN_PROGRESS",
            "Concurrent ingest with the same Idempotency-Key",
            HttpStatus.CONFLICT,
          );
        }
      }

      const ingestBatchId = uuidv4();
      let insertedCount = 0;

      for (const reading of command.body.readings) {
        const inserted = await tx
          .insert(measurements)
          .values({
            siteId: command.body.site_id,
            sourceReadingId: reading.source_reading_id,
            methanePpm: reading.methane_ppm.toFixed(6),
            recordedAt: new Date(reading.recorded_at),
            ingestBatchId,
          })
          .onConflictDoNothing({
            target: [measurements.siteId, measurements.sourceReadingId],
          })
          .returning({ id: measurements.id });

        if (inserted.length > 0) {
          insertedCount++;
        }
      }

      const [{ delta }] = await tx
        .select({ delta: sql<string>`SUM(${measurements.methanePpm})` })
        .from(measurements)
        .where(eq(measurements.ingestBatchId, ingestBatchId));
      const deltaStr = parseFloat(delta ?? "0").toFixed(6);

      const [updatedSite] = await tx
        .update(sites)
        .set({
          totalEmissionsToDate: sql`${sites.totalEmissionsToDate} + ${deltaStr}::numeric`,
          version: sql`${sites.version} + 1`,
          updatedAt: new Date(),
        })
        .where(eq(sites.id, command.body.site_id))
        .returning();

      await tx.insert(outboxEvents).values({
        eventType: "measurements.ingested",
        aggregateId: command.body.site_id,
        payload: {
          ingest_batch_id: ingestBatchId,
          site_id: command.body.site_id,
          inserted_count: insertedCount,
          delta_emissions: deltaStr,
        },
      });

      const response: IngestResultDto = {
        ingest_batch_id: ingestBatchId,
        site_id: command.body.site_id,
        received_count: command.body.readings.length,
        inserted_count: insertedCount,
        skipped_count: command.body.readings.length - insertedCount,
        delta_emissions: deltaStr,
        total_emissions_to_date: updatedSite.totalEmissionsToDate,
      };

      await tx
        .update(ingestIdempotency)
        .set({
          status: "completed",
          responseBody: response,
          ingestBatchId,
        })
        .where(
          and(
            eq(ingestIdempotency.siteId, command.body.site_id),
            eq(ingestIdempotency.idempotencyKey, command.idempotencyKey),
          ),
        );

      return response;
    });
  }

  private isDeadlock(err: unknown): boolean {
    return (
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      (err as { code: string }).code === "40P01"
    );
  }

  private redisKey(command: IngestBatchCommand): string {
    return `idem:${command.body.site_id}:${command.idempotencyKey}`;
  }

  private async tryRedisCache(
    command: IngestBatchCommand,
  ): Promise<IngestResultDto | null> {
    if (this.redis.status !== "ready") return null;
    try {
      const raw = await this.redis.get(this.redisKey(command));
      if (!raw) return null;
      const parsed = JSON.parse(raw) as {
        requestHash: string;
        response: IngestResultDto;
      };
      if (parsed.requestHash !== command.requestHash) {
        this.observability.recordIdempotencyConflict();
        throw new AppException(
          "IDEMPOTENCY_CONFLICT",
          "Idempotency-Key was already used with a different request body",
          HttpStatus.CONFLICT,
        );
      }
      return parsed.response;
    } catch (err) {
      if (err instanceof AppException) throw err;
      return null;
    }
  }

  private async cacheInRedis(
    command: IngestBatchCommand,
    response: IngestResultDto,
  ) {
    if (this.redis.status !== "ready") return;
    try {
      await this.redis.set(
        this.redisKey(command),
        JSON.stringify({
          requestHash: command.requestHash,
          response,
        }),
        "EX",
        IDEMPOTENCY_TTL_HOURS * 3600,
      );
    } catch {
      // non-fatal
    }
  }
}
