import { Injectable } from "@nestjs/common";

@Injectable()
export class ObservabilityService {
  private ingestBatchesTotal = 0;
  private ingestDuplicatesTotal = 0;
  private ingestRowsInsertedTotal = 0;
  private ingestIdempotencyConflictsTotal = 0;

  recordBatch(insertedCount: number) {
    this.ingestBatchesTotal += 1;
    this.ingestRowsInsertedTotal += insertedCount;
  }

  recordDuplicateReplay() {
    this.ingestDuplicatesTotal += 1;
  }

  recordIdempotencyConflict() {
    this.ingestIdempotencyConflictsTotal += 1;
  }

  getMetrics() {
    return {
      ingest_batches_total: this.ingestBatchesTotal,
      ingest_duplicates_total: this.ingestDuplicatesTotal,
      ingest_rows_inserted_total: this.ingestRowsInsertedTotal,
      ingest_idempotency_conflicts_total: this.ingestIdempotencyConflictsTotal,
    };
  }

  toPrometheusText(): string {
    const m = this.getMetrics();
    return [
      `# HELP ingest_batches_total Total ingest batches processed`,
      `# TYPE ingest_batches_total counter`,
      `ingest_batches_total ${m.ingest_batches_total}`,
      `# HELP ingest_duplicates_total Idempotent replays served from cache`,
      `# TYPE ingest_duplicates_total counter`,
      `ingest_duplicates_total ${m.ingest_duplicates_total}`,
      `# HELP ingest_rows_inserted_total Measurement rows inserted`,
      `# TYPE ingest_rows_inserted_total counter`,
      `ingest_rows_inserted_total ${m.ingest_rows_inserted_total}`,
      `# HELP ingest_idempotency_conflicts_total Conflicting idempotency keys`,
      `# TYPE ingest_idempotency_conflicts_total counter`,
      `ingest_idempotency_conflicts_total ${m.ingest_idempotency_conflicts_total}`,
    ].join("\n");
  }
}
