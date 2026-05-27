import { z } from "zod";

export const complianceStatusSchema = z.enum([
  "within_limit",
  "limit_exceeded",
]);

export const siteMetricsSchema = z.object({
  site_id: z.string().uuid(),
  name: z.string(),
  emission_limit: z.string(),
  total_emissions_to_date: z.string(),
  compliance_status: complianceStatusSchema,
  utilization_percent: z.number(),
  measurement_count: z.number().int(),
  last_ingest_at: z.string().nullable(),
});

export type SiteMetricsDto = z.infer<typeof siteMetricsSchema>;
