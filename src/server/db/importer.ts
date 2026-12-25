import "server-only";
import { Client } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import { connection } from "./config.ts";
import { accessQuery, importSchemaQuery } from "./queries/access.ts";
import { releaseInput, storeRelease } from "./repositories/import.ts";

export class ObservationMigrationRequired extends Error {}

// No route imports this job-only entry point. One connection per trusted job.
export async function importRelease(input: unknown) {
  if (!releaseInput.safeParse(input).success) throw new Error("Invalid release metadata");
  try {
    const client = new Client({
      connectionString: connection("importer").href,
      connectionTimeoutMillis: 7000,
      query_timeout: 15000,
    });
    try {
      await client.connect();
      const db = drizzle(client);
      const access = await db.execute<{ permitted: boolean }>(accessQuery("dimin_importer"));
      if (access.rows[0]?.permitted !== true) throw new Error("Incorrect importer privileges");
      const columns = await db.execute<{ ready: boolean }>(importSchemaQuery());
      if (columns.rows[0]?.ready !== true) throw new ObservationMigrationRequired();
      return await storeRelease(db, input);
    } finally {
      await client.end();
    }
  } catch (error) {
    if (error instanceof ObservationMigrationRequired) throw error;
    throw new Error("Release rejected or importer unavailable");
  }
}
