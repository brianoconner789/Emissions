import { config } from "dotenv";
import * as path from "path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { DEFAULT_DATABASE_URL } from "./setup-env";

const envPath = path.resolve(__dirname, "../../../.env");
config({ path: envPath });

export default async function globalSetup() {
  const connectionString = process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL;
  process.env.DATABASE_URL = connectionString;

  const pool = new Pool({ connectionString });
  const db = drizzle(pool);

  try {
    await migrate(db, {
      migrationsFolder: path.join(__dirname, "../drizzle"),
    });
  } finally {
    await pool.end();
  }
}
