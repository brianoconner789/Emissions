import { config } from "dotenv";
import * as path from "path";

/** Matches docker-compose default (host port 5433). */
export const DEFAULT_DATABASE_URL =
  "postgresql://emissions:emissions@localhost:5433/emissions";

const envPath = path.resolve(__dirname, "../../../.env");
config({ path: envPath });

if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = DEFAULT_DATABASE_URL;
}
