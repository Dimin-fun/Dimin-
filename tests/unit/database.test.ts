/// <reference types="emscripten" />
import { beforeAll, afterAll, it, expect, describe, vi } from "vitest";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { neonConfig } from "@neondatabase/serverless";
import {
  manifestQuery,
  validateRow,
  type ManifestRow,
} from "../../src/server/registry/release";
import { prepareImport } from "../../src/server/catalog/metadata";
import { applyMigrations } from "../../db/runner";
import { connection, migrationTarget } from "../../src/server/db/config";
import { databaseHealth } from "../../src/server/db/health";
import { createHash } from "node:crypto";
import { accessQuery, importSchemaQuery } from "../../src/server/db/queries/access";
import { revisionPage } from "../../src/server/db/queries/catalog";
import { releaseInput, storeRelease } from "../../src/server/db/repositories/import";

import { collectionQuery, detailQuery } from "../../src/server/db/queries/explorer";
import { listParams, detailParams } from "../../src/server/catalog/params";
import type { Detail, Listing } from "../../src/shared/explorer";
const fixture = {
  publisher: { name: "Test publisher", sourceUrl: "https://example.org/test" },
  model: {
    name: "Test model",
    slug: "test-only",
    sourceUrl: "https://example.org/test/model",
    family: null,
    architecture: null,
    license: null,
  },
  upstreamRevision: "v1",
  publishedAt: null,
  parent: null,
  artifacts: [
    {
      relativePath: "data/test",
      bytes: "9007199254740993",
      sha256: "a".repeat(64),
      digestSource: "publisher",
    },
  ],
  manifest: { formatVersion: 1, digest: "b".repeat(64) },
};

describe("isolated PostgreSQL", () => {
  const pg = new PGlite();
  const db = drizzle(pg);
  const query = (s: string, p?: string[]) => pg.query<Record<string, unknown>>(s, p);
  const run = () => applyMigrations(query);
  const role = (name: "runtime" | "importer" | "migrator") => pg.exec("SET ROLE dimin_" + name);
  beforeAll(async () => {
    // The in-memory PostgreSQL cluster starts with the postgres database.
    await pg.exec(readFileSync("db/roles.sql", "utf8").replaceAll("dimin_dev", "postgres"));
    await role("migrator");
    expect(await run()).toBe(4);
    await role("importer");
    await storeRelease(db, fixture);
  }, 30000);
  afterAll(() => pg.close());
  it("applies the reviewed migration once and detects ledger drift", async () => {
    await role("migrator");
    expect(await run()).toBe(0);
    const tables = await query("select tablename from pg_tables where schemaname='dimin'");
    expect(tables.rows).toHaveLength(9);
    const { rows } = await query("select tag,checksum from dimin_meta.migrations order by tag");
    await query("update dimin_meta.migrations set checksum='invalid' where tag=$1", [
      String(rows[0].tag),
    ]);
    await expect(run()).rejects.toThrow(/history/);
    await query("update dimin_meta.migrations set checksum=$1 where tag=$2", [
      String(rows[0].checksum),
      String(rows[0].tag),
    ]);
  });
  it("deduplicates replays and rejects conflicting immutable releases", async () => {
    await role("importer");
    expect((await storeRelease(db, fixture)).inserted).toBe(false);
    await expect(
      storeRelease(db, { ...fixture, manifest: { formatVersion: 1, digest: "c".repeat(64) } }),
    ).rejects.toThrow();
    expect((await query("select * from dimin.import_runs")).rows).toHaveLength(1);
    expect((await query("select bytes::text as size from dimin.artifacts")).rows[0].size).toBe(
      "9007199254740993",
    );
  });
  it("rolls back new records when ancestry cannot be established", async () => {
    await role("importer");
    await expect(
      storeRelease(db, {
        ...fixture,
        model: { ...fixture.model, slug: "second", sourceUrl: "https://example.org/other" },
        upstreamRevision: "v2",
        parent: { upstreamRevision: "v1", evidenceUrl: "https://example.org/parent" },
      }),
    ).rejects.toThrow("Unknown parent");
    expect((await query("select id from dimin.models")).rows).toHaveLength(1);
  });
  it("accepts documented ancestry and paginates under read-only access", async () => {
    await role("importer");
    await storeRelease(db, {
      ...fixture,
      upstreamRevision: "v2",
      parent: { upstreamRevision: "v1", evidenceUrl: "https://example.org/parent" },
    });
    await role("runtime");
    const [first] = await revisionPage(db, { slug: "test-only", limit: 1 });
    const [second] = await revisionPage(db, {
      slug: "test-only",
      limit: 1,
      cursor: { id: first.id, at: first.at },
    });
    expect(first.parentId).toBe(second.id);
    expect([first.upstream, second.upstream]).toEqual(["v2", "v1"]);
    expect(() => revisionPage(db, { slug: "invalid' or true" })).toThrow();
  });
  it("reads distinct file outcomes, history and exact sizes through the runtime role", async () => {
    await role("migrator");
    await pg.exec("begin");
    try {
      for (const [status, ref, day] of [
        ["mismatch", "a", 1],
        ["match", "a", 2],
        ["match", "a", 3],
        ["inconclusive", "a", 4],
        ["mismatch", "b", 5],
      ]) {
        await query(
          "insert into dimin.checks(artifact_id,method,status,evidence_ref,checked_at) select a.id,'sha256',$1,$2,$3 from dimin.artifacts a join dimin.revisions r on r.id=a.revision_id where r.upstream_revision='v2'",
          [String(status), "https://example.org/" + ref, "2026-01-0" + day],
        );
      }
      await role("runtime");
      const list = async (filters: object, monitor = true) =>
        (await db.execute<Listing>(collectionQuery(listParams.parse(filters), monitor)))
          .rows[0];
      const page = await list({
        q: "Test model",
        minBytes: "9007199254740993",
        publisher: "test",
        sort: "largest",
      });
      expect(page.stats).toMatchObject({ models: 1, files: 2, matched: 0, pending: 1 });
      expect(page.total).toBe(2);
      expect((await list({}, false)).total).toBe(1);
      expect((await list({ status: "Pending" })).total).toBe(1);
      expect((await list({ maxBytes: "9007199254740992" })).total).toBe(0);
      const current = (await list({ status: "Mismatch" })).items[0];
      const detail = (
        await db.execute<{ item: Detail }>(
          detailQuery(current.id, detailParams.parse({ version: current.version })),
        )
      ).rows[0].item;
      expect(detail.parent).toBe("v1");
      expect(detail.history).toHaveLength(2);
      expect(detail.artifacts[0]).toMatchObject({
        bytes: "9007199254740993",
        status: "Mismatch",
        reference: "https://example.org/b",
      });
      await role("migrator");
      await pg.exec("delete from dimin.checks where evidence_ref='https://example.org/b'");
      await role("runtime");
      expect((await list({})).stats?.matched).toBe(1);
    } finally {
      await pg.exec("rollback");
    }
  });
  it("rejects changes, cycles, missing evidence and cross-model references at the SQL boundary", async () => {
    await role("migrator");
    await expect(
      query("update dimin.revisions set upstream_revision='rewrite'"),
    ).rejects.toMatchObject({ code: "23514" });
    await expect(
      query(
        "insert into dimin.revisions(model_id,upstream_revision,parent_id) select model_id,'no-proof',id from dimin.revisions limit 1",
      ),
    ).rejects.toMatchObject({ code: "23514" });
    await expect(
      query(`with m as (select id from dimin.models limit 1), ids as (select gen_random_uuid() a,gen_random_uuid() b)
   insert into dimin.revisions (id,model_id,upstream_revision,parent_id,evidence_url)
   select a,id,'one',b,'https://example.org/a' from ids,m union all select b,id,'two',a,'https://example.org/b' from ids,m`),
    ).rejects.toMatchObject({ code: "23503" });
    await expect(
      query(`with second as (insert into dimin.models(slug,name,publisher_id,source_url) select 'other','Other',publisher_id,'https://example.org/other' from dimin.models limit 1 returning id)
    insert into dimin.revisions(model_id,upstream_revision,parent_id,evidence_url) select second.id,'bad',r.id,'https://example.org/parent' from second,dimin.revisions r limit 1`),
    ).rejects.toMatchObject({ code: "23503" });
  });
  it("rejects invalid or duplicate artifacts at both boundaries", async () => {
    await role("importer");
    for (const [path, size, hash] of [
      ["../escape", "1", "a".repeat(64)],
      ["x", "-1", "a".repeat(64)],
      ["x", "1", "A".repeat(64)],
      ["/absolute", "1", "a".repeat(64)],
    ]) {
      expect(
        releaseInput.safeParse({
          ...fixture,
          artifacts: [
            { ...fixture.artifacts[0], relativePath: path, bytes: size, sha256: hash },
          ],
        }).success,
      ).toBe(false);
      await expect(
        query(
          "insert into dimin.artifacts(revision_id,relative_path,bytes,sha256,digest_source) select id,$1,$2,$3,'publisher' from dimin.revisions limit 1",
          [path, size, hash],
        ),
      ).rejects.toMatchObject({ code: "23514" });
    }
    await expect(
      query(
        "insert into dimin.artifacts(revision_id,relative_path,bytes,sha256,digest_source) select revision_id,relative_path,bytes,sha256,digest_source from dimin.artifacts",
      ),
    ).rejects.toMatchObject({ code: "23505" });
  });
  it("persists the public metadata and deduplicates a later observation", async () => {
    await role("importer");
    const first = await prepareImport(readFileSync("docs/qwen-metadata.json"));
    const receipt = await storeRelease(db, first.release);
    await role("runtime");
    const registryRow = (
      await db.execute<ManifestRow>(manifestQuery(first.release.model.slug, receipt.revisionId))
    ).rows[0];
    expect((await validateRow(registryRow))?.digest).toBe(first.digest);
    expect(
      await validateRow({ ...registryRow, digest: first.record.artifacts[0].sha256! }),
    ).toBeUndefined();
    await role("importer");
    const later = { ...first.record, observedAt: "2030-01-01T00:00:00Z" };
    const next = await prepareImport(Buffer.from(JSON.stringify(later)));
    expect(await storeRelease(db, next.release)).toEqual({
      revisionId: receipt.revisionId,
      inserted: false,
    });
    const { rows } = await query(
      "select r.observed_at,r.source_url,r.parameter_count::text as total,m.digest,a.digest_source from dimin.revisions r join dimin.manifests m on r.id=m.revision_id join dimin.artifacts a on a.revision_id=r.id where r.id=$1",
      [receipt.revisionId],
    );
    expect(rows).toEqual([
      {
        observed_at: new Date(first.record.observedAt),
        source_url: first.record.sourceUrl,
        total: first.record.parameterCount,
        digest: first.digest,
        digest_source: "publisher",
      },
    ]);
    expect((await query("select * from dimin.checks")).rows).toHaveLength(0);
  });
  it("enforces role isolation and atomic counter reservations", async () => {
    for (const roleName of ["runtime", "importer"] as const) {
      await role(roleName);
      const result = await db.execute(
        accessQuery(roleName === "runtime" ? "dimin_runtime" : "dimin_importer"),
      );
      expect(result.rows).toEqual([{ permitted: true }]);
      for (const denied of [
        "create table dimin.bad(id int)",
        "delete from dimin.models",
        "select * from dimin.rate_windows",
        "insert into dimin.checks default values",
        "insert into dimin.anchors default values",
        "select * from dimin_meta.migrations",
      ])
        await expect(query(denied)).rejects.toMatchObject({ code: "42501" });
    }
    const day = "select dimin.reserve_claude_day(repeat('f',64),1) ok";
    await expect(query(day)).rejects.toMatchObject({ code: "42501" });
    const reserve = "select dimin.reserve_window(repeat('a',64),'catalog',1) ok";
    await expect(query(reserve)).rejects.toMatchObject({ code: "42501" });
    const paid = "select dimin.admit_paid(repeat('f',64),20) decision";
    await expect(query(paid)).rejects.toMatchObject({ code: "42501" });
    await role("runtime");
    await expect(query(day)).rejects.toMatchObject({ code: "42501" });
    expect((await query(paid)).rows[0].decision).toBe("allowed");
    expect(
      (await query("select dimin.admit_paid(repeat('e',64),20) decision")).rows[0].decision,
    ).toBe("budget");
    expect(
      (await query("select dimin.reserve_window(repeat('c',64),'paid_day',1) ok")).rows[0].ok,
    ).toBe(false);
    await expect(query("insert into dimin.models default values")).rejects.toMatchObject({
      code: "42501",
    });
    await expect(run()).rejects.toThrow("Wrong migration role");
    expect(
      (
        await query(
          "select dimin.reserve_window(repeat('b',64),'catalog',1) a, dimin.reserve_window(repeat('b',64),'catalog',1) b",
        )
      ).rows,
    ).toEqual([{ a: true, b: false }]);
  });
});

const host = "ep-test.us-east-1.aws.neon.tech";
const runtime =
  "postgresql://dimin_runtime:test@" +
  host.replace("ep-test", "ep-test-pooler") +
  "/dimin_dev?sslmode=require";
it("rejects privilege mistakes, URL overrides, preview and mismatched migration targets before connecting", () => {
  const env = {
    DATABASE_URL: runtime,
    IMPORT_DATABASE_URL: runtime.replace("runtime", "importer"),
    DATABASE_URL_UNPOOLED: runtime.replace("runtime", "migrator").replace("-pooler", ""),
  };
  expect(migrationTarget(host, env).hostname).toBe(host);
  expect(() => migrationTarget("ep-other", env)).toThrow();
  expect(() =>
    migrationTarget(host, {
      ...env,
      IMPORT_DATABASE_URL: env.IMPORT_DATABASE_URL.replace("ep-test", "ep-other"),
    }),
  ).toThrow();
  for (const bad of [
    runtime.replace("runtime", "owner"),
    runtime.replace("-pooler", ""),
    runtime.replace("require", "disable"),
    runtime + "&user=dimin_migrator",
    runtime + "&host=elsewhere",
    runtime.replace("dimin_dev", "dimin_prod"),
  ])
    expect(() => connection("runtime", { DATABASE_URL: bad })).toThrow();
  expect(() => connection("importer", { IMPORT_DATABASE_URL: runtime })).toThrow();
  expect(() => connection("migration", { DATABASE_URL_UNPOOLED: runtime })).toThrow();
  expect(() => connection("runtime", { ...env, VERCEL_ENV: "preview" })).toThrow();
  const prod = {
    VERCEL_ENV: "production",
    DATABASE_URL: runtime.replace("dimin_dev", "dimin_prod"),
  };
  expect(connection("runtime", prod).pathname).toBe("/dimin_prod");
  expect(() => connection("runtime", { ...prod, VERCEL_ENV: "preview" })).toThrow();
});
it("reports a Neon transport failure without exposing credentials", async () => {
  const initial = neonConfig.fetchFunction;
  const reject = vi.fn(async () => {
    throw new Error(runtime);
  });
  try {
    vi.stubEnv("DATABASE_URL", runtime);
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("VERCEL_TARGET_ENV", "");
    vi.stubEnv("VERCEL", "");
    neonConfig.fetchFunction = reject;
    expect(await databaseHealth()).toEqual({ available: false });
    expect(reject).toHaveBeenCalledOnce();
  } finally {
    neonConfig.fetchFunction = initial;
    vi.unstubAllEnvs();
  }
});

it("accepts an authorized Neon HTTP response and rejects an excessive grant", async () => {
  const original = neonConfig.fetchFunction;
  try {
    vi.stubEnv("DATABASE_URL", runtime);
    for (const flag of ["VERCEL", "VERCEL_ENV", "VERCEL_TARGET_ENV"]) vi.stubEnv(flag, "");
    for (const permitted of [true, false]) {
      neonConfig.fetchFunction = async () =>
        Response.json({
          command: "SELECT",
          rowCount: 1,
          fields: [{ name: "permitted", dataTypeID: 16 }],
          rows: [[permitted ? "t" : "f"]],
        });
      expect(await databaseHealth()).toEqual({ available: permitted });
    }
  } finally {
    neonConfig.fetchFunction = original;
    vi.unstubAllEnvs();
  }
});

it("returns a validation failure for invalid sizes and ambiguous paths without throwing", () => {
  for (const value of ["bad", "40.0", "1e3", "99999999999999999999"]) {
    expect(
      releaseInput.safeParse({
        ...fixture,
        artifacts: [{ ...fixture.artifacts[0], bytes: value }],
      }).success,
    ).toBe(false);
  }
  for (const names of [["test", "Test"], ["test", "test/child"], ["con.txt"]]) {
    const artifacts = names.map((relativePath) => ({ ...fixture.artifacts[0], relativePath }));
    expect(releaseInput.safeParse({ ...fixture, artifacts }).success).toBe(false);
  }
});

it("upgrades an existing Phase 05 database without rewriting original records", async () => {
  const prior = new PGlite();
  const db = drizzle(prior);
  const query = (s: string, p?: string[]) => prior.query<Record<string, unknown>>(s, p);
  try {
    await prior.exec(readFileSync("db/roles.sql", "utf8").replaceAll("dimin_dev", "postgres"));
    await prior.exec("SET ROLE dimin_migrator");
    const source = readFileSync("db/migrations/0000_botanical_catalog.sql", "utf8").replaceAll(
      "\r\n",
      "\n",
    );
    await prior.exec(source);
    await prior.exec(`
     create schema dimin_meta;
     create table dimin_meta.migrations(tag text primary key,checksum text not null,applied_at timestamptz not null default now());
     insert into dimin.publishers(name,source_url) values ('Fixture','https://example.org');
     insert into dimin.models(name,slug,publisher_id,source_url) select 'Legacy','legacy',id,'https://example.org/model' from dimin.publishers;
     insert into dimin.revisions(model_id,upstream_revision) select id,'first' from dimin.models;
   `);
    await query(
      "insert into dimin_meta.migrations(tag,checksum) values ('0000_botanical_catalog',$1)",
      [createHash("sha256").update(source).digest("hex")],
    );
    await prior.exec("SET ROLE dimin_importer");
    expect((await db.execute(importSchemaQuery())).rows).toEqual([{ ready: false }]);
    await prior.exec("SET ROLE dimin_migrator");
    expect(await applyMigrations(query)).toBe(3);
    expect(await applyMigrations(query)).toBe(0);
    await prior.exec("SET ROLE dimin_importer");
    expect((await db.execute(importSchemaQuery())).rows).toEqual([{ ready: true }]);
    expect(
      (
        await query(
          "select upstream_revision,observed_at,source_url,parameter_count from dimin.revisions",
        )
      ).rows,
    ).toEqual([
      {
        upstream_revision: "first",
        observed_at: null,
        source_url: null,
        parameter_count: null,
      },
    ]);
  } finally {
    await prior.close();
  }
}, 30000);
