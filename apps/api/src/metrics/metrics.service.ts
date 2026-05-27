import { Inject, Injectable } from "@nestjs/common";
import { count, eq, max } from "drizzle-orm";
import { DRIZZLE, DrizzleDB } from "../database/drizzle.module";
import { measurements } from "../database/schema";
import { SitesService } from "../sites/sites.service";

@Injectable()
export class MetricsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
    private readonly sitesService: SitesService,
  ) {}

  async getSiteMetrics(siteId: string) {
    const site = await this.sitesService.findById(siteId);

    const [agg] = await this.db
      .select({
        measurementCount: count(measurements.id),
        lastIngestAt: max(measurements.createdAt),
      })
      .from(measurements)
      .where(eq(measurements.siteId, siteId));

    const total = parseFloat(site.totalEmissionsToDate);
    const limit = parseFloat(site.emissionLimit);
    const utilizationPercent =
      limit > 0 ? Math.round((total / limit) * 10000) / 100 : 0;

    const complianceStatus =
      total > limit ? ("limit_exceeded" as const) : ("within_limit" as const);

    return {
      site_id: site.id,
      name: site.name,
      emission_limit: site.emissionLimit,
      total_emissions_to_date: site.totalEmissionsToDate,
      compliance_status: complianceStatus,
      utilization_percent: utilizationPercent,
      measurement_count: Number(agg?.measurementCount ?? 0),
      last_ingest_at: agg?.lastIngestAt
        ? agg.lastIngestAt.toISOString()
        : null,
    };
  }
}
