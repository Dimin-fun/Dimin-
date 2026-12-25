import { databaseHealth } from "../src/server/db/health.ts";
import { sql } from "drizzle-orm";
import { runtimeDatabase } from "../src/server/db/client.ts";
import { connection } from "../src/server/db/config.ts";

try {
  connection("runtime");
  if ((await databaseHealth()).available)
    console.log("Database available. Runtime catalog permissions verified.");
  else {
    // CLI-only diagnostics. Public health endpoints intentionally expose just a boolean.
    let reason = "Check connectivity, migrations and runtime grants.";
    try {
      const result = await runtimeDatabase().execute<{ missing: boolean }>(
        sql`select to_regprocedure('dimin.admit_paid(text,integer)') is null as missing`,
      );
      if (result.rows[0]?.missing === true)
        reason =
          "Paid admission function missing. Review the migration 0003 ledger with the database owner. See docs/NEON.md.";
    } catch {
      // Do not emit driver diagnostics, SQL or connection details.
    }
    console.error("Database unavailable.", reason);
    process.exitCode = 1;
  }
} catch {
  console.error(
    "Database unavailable. Check DATABASE_URL for the pooled dimin_runtime login, environment, database name and TLS settings.",
  );
  process.exitCode = 1;
}
