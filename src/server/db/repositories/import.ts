import "server-only";
import { createHash } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { z } from "zod";
import {
  distinctPaths,
  portablePath,
  sha256 as digest,
  size,
} from "../../../shared/manifest.js";
import {
  publishers,
  models,
  revisions,
  artifacts,
  manifests,
  importRuns,
} from "../../../../db/schema.ts";

const label = z.string().trim().min(1).max(256);
const address = z
  .url()
  .max(1024)
  .regex(/^https:\/\/[a-zA-Z0-9.-]+(\/[^\s?#]*)?$/);
const file = z.strictObject({
  relativePath: portablePath,
  bytes: size,
  sha256: digest,
  digestSource: z.enum(["publisher", "computed", "independent"]),
});
export const releaseInput = z
  .strictObject({
    publisher: z.strictObject({ name: label, sourceUrl: address }),
    model: z.strictObject({
      slug: z
        .string()
        .max(160)
        .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
      name: label,
      sourceUrl: address,
      family: label.nullable(),
      architecture: label.nullable(),
      license: label.nullable(),
    }),
    upstreamRevision: label,
    publishedAt: z.iso.datetime({ offset: true }).nullable(),
    observation: z
      .strictObject({
        at: z.iso.datetime({ precision: 0 }),
        sourceUrl: address,
        parameterCount: size.nullable(),
      })
      .optional(),
    parent: z.strictObject({ upstreamRevision: label, evidenceUrl: address }).nullable(),
    artifacts: z.array(file).min(1).max(1000),
    manifest: z
      .strictObject({ formatVersion: z.int().min(1).max(2147483647), digest })
      .optional(),
  })
  .refine(
    (x) =>
      x.parent?.upstreamRevision !== x.upstreamRevision &&
      distinctPaths(x.artifacts.map((a) => a.relativePath)),
  );

// Internal trusted writer only. Replaying an identical release is a no-op.
// A conflicting identity fails the transaction rather than replacing evidence.
export async function storeRelease(
  db: Pick<PgDatabase<PgQueryResultHKT>, "transaction">,
  input: unknown,
) {
  const data = releaseInput.parse(input);
  data.artifacts.sort((a, b) => (a.relativePath < b.relativePath ? -1 : 1));
  // Observation time is evidence of the first receipt, never a new release identity.
  const identity = {
    ...data,
    observation: data.observation && { ...data.observation, at: undefined },
  };
  const key = createHash("sha256").update(JSON.stringify(identity)).digest("hex");
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${key},0))`);
    const [prior] = await tx.select().from(importRuns).where(eq(importRuns.inputDigest, key));
    if (prior) return { revisionId: prior.revisionId, inserted: false };
    await tx.insert(publishers).values(data.publisher).onConflictDoNothing();
    const [publisher] = await tx
      .select()
      .from(publishers)
      .where(eq(publishers.sourceUrl, data.publisher.sourceUrl));
    if (!publisher || publisher.name !== data.publisher.name)
      throw new Error("Publisher conflict");
    const item = { ...data.model, publisherId: publisher.id };
    await tx.insert(models).values(item).onConflictDoNothing();
    const [model] = await tx.select().from(models).where(eq(models.slug, item.slug));
    if (
      !model ||
      Object.keys(item).some(
        (k) => item[k as keyof typeof item] !== model[k as keyof typeof item],
      )
    )
      throw new Error("Model conflict");
    const [parent] = data.parent
      ? await tx
          .select({ id: revisions.id })
          .from(revisions)
          .where(
            and(
              eq(revisions.modelId, model.id),
              eq(revisions.upstreamRevision, data.parent.upstreamRevision),
            ),
          )
      : [];
    if (data.parent && !parent) throw new Error("Unknown parent");
    const [revision] = await tx
      .insert(revisions)
      .values({
        modelId: model.id,
        upstreamRevision: data.upstreamRevision,
        observedAt: data.observation ? new Date(data.observation.at) : null,
        parameterCount:
          data.observation?.parameterCount != null
            ? BigInt(data.observation.parameterCount)
            : null,
        sourceUrl: data.observation?.sourceUrl,
        publishedAt: data.publishedAt ? new Date(data.publishedAt) : null,
        parentId: parent?.id,
        evidenceUrl: data.parent?.evidenceUrl,
      })
      .returning({ id: revisions.id });
    const revisionId = revision.id;
    await tx
      .insert(artifacts)
      .values(data.artifacts.map((a) => ({ ...a, revisionId, bytes: BigInt(a.bytes) })));
    if (data.manifest) await tx.insert(manifests).values({ ...data.manifest, revisionId });
    await tx.insert(importRuns).values({ revisionId, inputDigest: key });
    return { revisionId, inserted: true };
  });
}
