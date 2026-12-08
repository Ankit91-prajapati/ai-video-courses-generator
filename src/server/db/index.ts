import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { env } from "@/lib/env";
import * as schema from "./schema";

function createDb() {
  const client = neon(env().DATABASE_URL);
  return drizzle({ client, schema, casing: "snake_case" });
}

type Db = ReturnType<typeof createDb>;

// Reuse one client across hot reloads in development.
const globalForDb = globalThis as unknown as { __db?: Db };

/** Lazily created so importing this module never throws during build. */
export function getDb(): Db {
  globalForDb.__db ??= createDb();
  return globalForDb.__db;
}

export { schema };
