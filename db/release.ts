// Operator-only entry point. No dotenv, hosted execution or automatic migrations.
import { Client } from "@neondatabase/serverless";
import { releaseTarget } from "../src/server/db/config.ts";
import { applyMigrations } from "./runner.ts";

async function main() {
  const target = releaseTarget(process.argv.slice(2));
  const client = new Client({
    connectionString: target.href,
    connectionTimeoutMillis: 7000,
    query_timeout: 20000,
  });
  try {
    await client.connect();
    const result = await client.query("select current_database() as name");
    if (result.rows[0]?.name !== target.pathname.slice(1)) throw new Error("Wrong database");
    const count = await applyMigrations((sql, params) => client.query(sql, params));
    console.log("Reviewed migrations applied", count);
  } finally {
    await client.end();
  }
}
main().catch(() => {
  console.error(
    "Release migration refused or failed. Check the isolated session, exact endpoint, target, role and reviewed checksums. See docs/DEPLOY.md.",
  );
  process.exitCode = 1;
});
