import "server-only";
import { and, desc, eq, lt, or, sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { z } from "zod";
import { models, revisions, publishers } from "../../../../db/schema.ts";

type Reader = Pick<PgDatabase<PgQueryResultHKT>, "select">;
const page = z.strictObject({
  slug: z
    .string()
    .max(160)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  limit: z.int().min(1).max(50).default(20),
  cursor: z.strictObject({ at: z.iso.datetime({ offset: true }), id: z.uuid() }).optional(),
});
export function revisionPage(db: Reader, input: unknown) {
  const { slug, limit, cursor } = page.parse(input);
  // Keep microseconds in the cursor instead of rounding through JavaScript Date.
  const boundary = cursor ? sql`${cursor.at}::timestamptz` : undefined;
  return db
    .select({
      id: revisions.id,
      upstream: revisions.upstreamRevision,
      parentId: revisions.parentId,
      evidenceUrl: revisions.evidenceUrl,
      publisher: publishers.name,
      model: models.name,
      published: revisions.publishedAt,
      at: sql<string>`to_char(${revisions.indexedAt} at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`,
    })
    .from(models)
    .innerJoin(publishers, eq(models.publisherId, publishers.id))
    .innerJoin(revisions, eq(revisions.modelId, models.id))
    .where(
      and(
        eq(models.slug, slug),
        cursor && boundary
          ? or(
              lt(revisions.indexedAt, boundary),
              and(eq(revisions.indexedAt, boundary), lt(revisions.id, cursor.id)),
            )
          : undefined,
      ),
    )
    .orderBy(desc(revisions.indexedAt), desc(revisions.id))
    .limit(limit);
}
