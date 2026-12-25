import "server-only";
import { encodeAbiParameters, keccak256 } from "viem";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { manifestDigest, revision, sha256 } from "../../shared/manifest.js";
import { modelId } from "../catalog/params";
import { snapshotDetail } from "../catalog/snapshots";
import { runtimeDatabase } from "../db/client";

export function deriveReleaseId(slug: string, upstream: string) {
  return keccak256(
    encodeAbiParameters(
      [{ type: "string" }, { type: "string" }, { type: "string" }],
      ["dimin.release.v1", modelId.parse(slug), revision.parse(upstream)],
    ),
  );
}

export const selection = z
  .strictObject({
    source: z.enum(["publisher", "index"]).default("index"),
    version: z.union([revision, z.uuid()]).optional(),
  })
  .refine(
    (v) =>
      !v.version ||
      (v.source === "publisher" ? revision : z.uuid()).safeParse(v.version).success,
  );
type Selection = z.output<typeof selection>;

export type ManifestRow = {
  slug: string;
  publisher: string;
  name: string;
  revision: string;
  digest: string;
  files: unknown[];
};

// Use the entire revision, never the current page of files. The sentinel row
// lets us reject oversized releases without accepting a partial manifest.
export function manifestQuery(id: string, version?: string) {
  return sql`with chosen as (
 select m.slug,p.name publisher,m.name,r.upstream_revision revision,r.id
 from dimin.models m join dimin.publishers p on m.publisher_id=p.id
 join dimin.revisions r on m.id=r.model_id
 where ${z.uuid().safeParse(id).success ? sql`m.id=${id}::uuid` : sql`m.slug=${id}`}
 ${version ? sql`and r.id=${version}::uuid` : sql``}
 order by r.indexed_at desc,r.id desc limit 1)
 select d.slug,d.publisher,d.name,d.revision,v.digest,
 (select json_agg(f) from (select relative_path path,bytes::text bytes,sha256 from dimin.artifacts
 where revision_id=d.id limit 1001) f) files
 from chosen d join dimin.manifests v on v.revision_id=d.id and v.format_version=1`;
}

export async function validateRow(row: ManifestRow) {
  const digest = await manifestDigest({
    format: "dimin.manifest.v1",
    model: row.publisher + "/" + row.name,
    revision: row.revision,
    files: row.files,
  });
  if (digest !== row.digest) return;
  return {
    publisher: row.publisher,
    releaseId: deriveReleaseId(row.slug, row.revision),
    digest,
  };
}

export async function loadRelease(id: string, query: Selection, signal: AbortSignal) {
  if (query.source === "publisher") {
    const record = await snapshotDetail(id, { ...query, cursor: 0, limit: 1, history: 0 });
    if (!record?.manifest || record.format !== 1) return;
    return {
      publisher: record.publisher,
      releaseId: deriveReleaseId(record.id, record.revision),
      digest: sha256.parse(record.manifest),
    };
  }
  const { rows } = await runtimeDatabase(signal).execute<ManifestRow>(
    manifestQuery(id, query.version),
  );
  if (rows[0]) return validateRow(rows[0]);
}
export type Release = NonNullable<Awaited<ReturnType<typeof loadRelease>>>;
