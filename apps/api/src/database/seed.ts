import { config } from "dotenv";
import * as path from "path";

config({ path: path.resolve(__dirname, "../../../../.env") });

import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { sites } from "./schema";

async function run() {
  const connectionString =
    process.env.DATABASE_URL ??
    "postgresql://emissions:emissions@localhost:5433/emissions";

  const pool = new Pool({ connectionString });
  const db = drizzle(pool);

  const seedSites = [
    {
      name: "North Well Pad Alpha",
      emissionLimit: "50000.000000",
      metadata: { region: "Alberta", operator: "Demo Corp" },
      totalEmissionsToDate: "12000.000000",
    },
    {
      name: "East Compressor Station",
      emissionLimit: "25000.000000",
      metadata: { region: "Saskatchewan", type: "compressor" },
      totalEmissionsToDate: "22000.000000",
    },
    {
      name: "South Flare Stack",
      emissionLimit: "10000.000000",
      metadata: { region: "BC", type: "flare" },
      totalEmissionsToDate: "11500.000000",
    },
  ];

  for (const site of seedSites) {
    await db.insert(sites).values(site).onConflictDoNothing();
  }

  console.log("Seed data applied (3 demo sites)");
  await pool.end();
}

run().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
