import { Inject, Injectable } from "@nestjs/common";
import { asc, eq } from "drizzle-orm";
import { CreateSiteInput } from "@emissions/shared";
import { DRIZZLE, DrizzleDB } from "../database/drizzle.module";
import { sites } from "../database/schema";
import { AppException } from "../common/errors/app.exception";
import { HttpStatus } from "@nestjs/common";

@Injectable()
export class SitesService {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async create(input: CreateSiteInput) {
    const [row] = await this.db
      .insert(sites)
      .values({
        name: input.name,
        emissionLimit: input.emission_limit.toFixed(6),
        metadata: input.metadata,
      })
      .returning();

    return this.toDto(row);
  }

  async findAll() {
    const rows = await this.db
      .select()
      .from(sites)
      .orderBy(asc(sites.createdAt));
    return rows.map((r) => this.toDto(r));
  }

  async findById(id: string) {
    const [row] = await this.db
      .select()
      .from(sites)
      .where(eq(sites.id, id))
      .limit(1);

    if (!row) {
      throw new AppException(
        "SITE_NOT_FOUND",
        `Site ${id} not found`,
        HttpStatus.NOT_FOUND,
      );
    }

    return row;
  }

  private toDto(row: typeof sites.$inferSelect) {
    return {
      id: row.id,
      name: row.name,
      emission_limit: row.emissionLimit,
      metadata: row.metadata as Record<string, unknown>,
      total_emissions_to_date: row.totalEmissionsToDate,
      created_at: row.createdAt.toISOString(),
      updated_at: row.updatedAt.toISOString(),
    };
  }
}
