import { z } from "zod";

export const readingSchema = z.object({
  source_reading_id: z.string().min(1).max(255),
  methane_ppm: z.coerce.number().nonnegative(),
  recorded_at: z.string().datetime({ offset: true }),
});

export const ingestBatchSchema = z.object({
  site_id: z.string().uuid(),
  readings: z.array(readingSchema).min(1).max(100),
});

export const ingestResultSchema = z.object({
  ingest_batch_id: z.string().uuid(),
  site_id: z.string().uuid(),
  received_count: z.number().int(),
  inserted_count: z.number().int(),
  skipped_count: z.number().int(),
  delta_emissions: z.string(),
  total_emissions_to_date: z.string(),
});

export type ReadingInput = z.infer<typeof readingSchema>;
export type IngestBatchInput = z.infer<typeof ingestBatchSchema>;
export type IngestResultDto = z.infer<typeof ingestResultSchema>;
