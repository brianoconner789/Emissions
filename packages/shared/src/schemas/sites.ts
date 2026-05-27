import { z } from "zod";

export const createSiteSchema = z.object({
  name: z.string().min(1).max(255),
  emission_limit: z.coerce.number().positive(),
  metadata: z.record(z.unknown()).default({}),
});

export const siteSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  emission_limit: z.string(),
  metadata: z.record(z.unknown()),
  total_emissions_to_date: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type CreateSiteInput = z.infer<typeof createSiteSchema>;
export type SiteDto = z.infer<typeof siteSchema>;
