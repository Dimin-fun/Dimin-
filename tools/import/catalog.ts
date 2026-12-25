import "server-only";
import { execFile } from "node:child_process";
import { pipeline } from "node:stream/promises";
import { lstat, open } from "node:fs/promises";
import { parseArgs, promisify } from "node:util";
import {
  confirmEvidence,
  limit,
  prepareImport,
  type Prepared,
} from "../../src/server/catalog/metadata.ts";
import { connection } from "../../src/server/db/config.ts";

async function readInput(path: string) {
  const before = await lstat(path);
  if (!before.isFile() || before.size > limit)
    throw new Error("Expected a regular metadata file");
  const input = await open(path, "r");
  try {
    const info = await input.stat();
    if (
      !info.isFile() ||
      info.size > limit ||
      info.dev !== before.dev ||
      info.ino !== before.ino
    )
      throw new Error("Invalid metadata file");
    const data = Buffer.alloc(info.size);
    let offset = 0;
    while (offset < data.length) {
      const chunk = await input.read(data, offset, data.length - offset, null);
      if (!chunk.bytesRead) throw new Error("Truncated file");
      offset += chunk.bytesRead;
    }
    const after = await input.stat();
    if (after.size !== info.size || after.mtimeMs !== info.mtimeMs)
      throw new Error("Metadata changed");
    return data;
  } finally {
    await input.close();
  }
}

async function refresh({ record }: Prepared) {
  const args = [
    "-m",
    "tools.catalog",
    "inspect",
    record.publisher + "/" + record.name,
    "--revision",
    record.revision,
    "--json",
    "--artifacts-stdin",
  ];
  const task = promisify(execFile)(process.platform === "win32" ? "python" : "python3", args, {
    encoding: "buffer",
    maxBuffer: limit,
    timeout: 22000,
    windowsHide: true,
    env: {
      NODE_ENV: process.env.NODE_ENV ?? "development",
      PATH: process.env.PATH,
      SystemRoot: process.env.SystemRoot,
      PYTHONNOUSERSITE: "1",
    },
  });
  const stdin = task.child.stdin;
  if (!stdin) throw new Error("Cannot send metadata selection");
  const selection = JSON.stringify(record.artifacts.map((a) => a.path));
  const [{ stdout }] = await Promise.all([task, pipeline([selection], stdin)]);
  return prepareImport(stdout);
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      "dry-run": { type: "boolean" },
      apply: { type: "boolean" },
      refresh: { type: "boolean" },
      target: { type: "string" },
    },
  });
  if (
    Boolean(values["dry-run"]) === Boolean(values.apply) ||
    positionals.length > 1 ||
    (values.apply && values.refresh) ||
    (values.apply ? !values.target || !positionals[0] : values.target !== undefined)
  ) {
    console.error(
      "Use --dry-run [--refresh] [metadata.json] or --apply --target POOLED_DEV_HOST metadata.json",
    );
    process.exitCode = 2;
    return;
  }
  const input = await prepareImport(
    await readInput(positionals[0] ?? "docs/qwen-metadata.json"),
  );
  const { record } = input;
  console.log(record.sourceUrl);
  console.log("Artifacts", record.artifacts.length, "Manifest SHA-256", input.digest);
  if (values["dry-run"]) {
    if (values.refresh) confirmEvidence(input, await refresh(input));
    console.log(values.refresh ? "Publisher metadata matched." : "Local validation only.");
    console.log("Dry run complete. No database connection or file verification.");
    return;
  }
  // Only the trusted job receives IMPORT_DATABASE_URL. No owner credentials or .env loader.
  if (
    process.env.NODE_ENV === "production" ||
    connection("importer").hostname !== values.target
  )
    throw new Error("Target mismatch");
  confirmEvidence(input, await refresh(input));
  const { importRelease, ObservationMigrationRequired } =
    await import("../../src/server/db/importer.ts");
  try {
    const result = await importRelease(input.release);
    console.log(result.inserted ? "Metadata inserted" : "Identical release already present");
  } catch (error) {
    if (!(error instanceof ObservationMigrationRequired)) throw error;
    console.error(
      "Import stopped before writing. Check migration 0001_revision_observations and column access. See docs/NEON.md.",
    );
    process.exitCode = 1;
  }
}
main().catch(() => {
  console.error(
    "Import refused. Check metadata, published sizes and SHA-256 values, source evidence, development target and importer access. See docs/CATALOG.md.",
  );
  process.exitCode = 1;
});
