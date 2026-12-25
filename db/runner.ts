import "server-only";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { z } from "zod";

const approved = new Map([
  [
    "0000_botanical_catalog",
    "c87e41d83de568165a25b94934d54214031669eb861684b0d7cc4ce176bd516b",
  ],
  [
    "0001_revision_observations",
    "12d91816e06d8fb94c3b95529e6e27c8a13c2fe574453d24997c15c146670392",
  ],
  ["0002_chat_daily_limit", "af1a0ed808478c3f1270167ce9592664dd99250c8636589df5f711785bf45858"],
  ["0003_bounded_usage", "39bba1d2b667eb221fe28e075c6bedaea0725428018603de5f306db6ebe4b0eb"],
]);

type Query = (
  statement: string,
  parameters?: string[],
) => Promise<{ rows: Record<string, unknown>[] }>;
function migrations() {
  const read = (file: string) =>
    readFileSync(new URL("./migrations/" + file, import.meta.url), "utf8").replaceAll(
      "\r\n",
      "\n",
    );
  const journal = z
    .object({ entries: z.array(z.object({ tag: z.string() })) })
    .parse(JSON.parse(read("meta/_journal.json")));
  if (journal.entries.length !== approved.size) throw new Error("Review pending SQL");
  return journal.entries.map(({ tag }, i) => {
    if ([...approved.keys()][i] !== tag) throw new Error("Unapproved migration");
    const source = read(tag + ".sql");
    const hash = createHash("sha256").update(source).digest("hex");
    if (approved.get(tag) !== hash) throw new Error("Migration checksum changed");
    return { tag, hash, commands: source.split("--> statement-breakpoint") };
  });
}

// A dedicated session holds both the transaction and the migration lock.
export async function applyMigrations(query: Query) {
  const files = migrations();
  await query("BEGIN");
  try {
    await query("SET LOCAL lock_timeout = '5s'");
    await query("SET LOCAL statement_timeout = '15s'");
    await query("SET LOCAL search_path = pg_catalog");
    const guard = await query(`SELECT current_user = 'dimin_migrator'
     AND NOT (rolsuper OR rolcreaterole OR rolcreatedb OR rolbypassrls)
     AND NOT EXISTS(SELECT FROM pg_auth_members WHERE member=r.oid)
     AS permitted FROM pg_roles r WHERE rolname=current_user`);
    if (guard.rows[0]?.permitted !== true) throw new Error("Wrong migration role");
    await query("SELECT pg_advisory_xact_lock(428747,5)");
    await query("CREATE SCHEMA IF NOT EXISTS dimin_meta");
    await query(
      "CREATE TABLE IF NOT EXISTS dimin_meta.migrations(tag text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())",
    );
    const { rows } = await query("SELECT tag,checksum FROM dimin_meta.migrations ORDER BY tag");
    if (rows.some((row, i) => files[i]?.tag !== row.tag || files[i]?.hash !== row.checksum))
      throw new Error("Migration history mismatch");
    for (const file of files.slice(rows.length)) {
      for (const command of file.commands) await query(command);
      await query("INSERT INTO dimin_meta.migrations(tag,checksum) VALUES ($1,$2)", [
        file.tag,
        file.hash,
      ]);
    }
    await query("COMMIT");
    return files.length - rows.length;
  } catch (error) {
    await query("ROLLBACK");
    throw error;
  }
}
