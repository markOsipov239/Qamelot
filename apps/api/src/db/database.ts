import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import * as schema from "./schema.js";

export type AppDatabase = NodePgDatabase<typeof schema>;

export function createDatabase(databaseUrl: string): { db: AppDatabase; pool: Pool } {
  const pool = new Pool({
    connectionString: databaseUrl,
    connectionTimeoutMillis: 3000,
    query_timeout: 15000,
  });
  return { db: drizzle(pool, { schema }), pool };
}
