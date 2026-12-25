import { Client } from "@neondatabase/serverless";
import { migrationTarget } from "../src/server/db/config.ts";
import { applyMigrations } from "./runner.ts";

async function main() {
  const target = migrationTarget(process.argv[2]);
  const client = new Client({
    connectionString: target.href,
    connectionTimeoutMillis: 7000,
    query_timeout: 20000,
  });
  try {
    await client.connect();
    const count = await applyMigrations((statement, values) => client.query(statement, values));
    console.log("Development migrations applied", count);
  } finally {
    await client.end();
  }
}
main().catch(() => {
  console.error(
    "Migration refused or failed. Check the explicit development hostname, direct migrator URL, grants and approved SQL checksums. See docs/NEON.md.",
  );
  process.exitCode = 1;
});
