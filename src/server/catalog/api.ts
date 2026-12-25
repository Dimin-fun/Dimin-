import "server-only";
import { publicDetail, publicListing } from "./public";
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { runtimeDatabase } from "../db/client";
import { collectionQuery, detailQuery, inventory } from "../db/queries/explorer";
import { freshness, type Listing, type Detail, type RecordSource } from "../../shared/explorer";
import { detailParams, modelId, listParams } from "./params";
import { snapshotDetail, snapshots } from "./snapshots";

type Route = "models" | "monitor" | "detail" | "status";
const errors = {
  400: "INVALID_REQUEST",
  404: "NOT_FOUND",
  429: "BUSY",
  503: "UNAVAILABLE",
  504: "TIMEOUT",
};
// Local concurrency guard bounds outstanding queries even with a slow upstream.
let active = 0;
export async function catalogResponse(request: Request, route: Route, id?: string) {
  const requestId = randomUUID(),
    params = new URL(request.url).searchParams;
  const timeout = AbortSignal.timeout(4500);
  const signal = AbortSignal.any([request.signal, timeout]);
  function failure(status: keyof typeof errors) {
    const retryable = status !== 404 && status !== 400;
    return Response.json(
      {
        data: null,
        source: params.get("source") === "publisher" ? "publisher" : "index",
        asOf: null,
        freshness: "unknown",
        requestId,
        error: { code: errors[status], retryable },
      },
      {
        status,
        headers: {
          "Cache-Control": "private, no-store",
          ...(retryable ? { "Retry-After": "5" } : {}),
        },
      },
    );
  }
  function send(data: unknown, source: RecordSource, asOf: string | null) {
    const payload = { data, source, asOf, freshness: freshness(asOf) };
    const cacheable =
      route !== "status" &&
      !params.has("q") &&
      !request.headers.has("authorization") &&
      !request.headers.has("cookie");
    const headers = new Headers({
      "Cache-Control": cacheable
        ? "public, max-age=10, s-maxage=20, stale-while-revalidate=10"
        : "private, no-store",
      "X-Request-ID": requestId,
    });
    if (cacheable) {
      const tag =
        'W/"' + createHash("sha256").update(JSON.stringify(payload)).digest("hex") + '"';
      headers.set("ETag", tag);
      if (request.headers.get("if-none-match") === tag)
        return new Response(null, { status: 304, headers });
    }
    return Response.json({ ...payload, requestId }, { headers });
  }
  if (request.url.length > 4096 || new Set(params.keys()).size !== params.size)
    return failure(400);
  const input = Object.fromEntries(params);
  if (active >= 24) return failure(429);
  active++;
  try {
    signal.throwIfAborted();
    if (route === "status") {
      if (params.size) return failure(400);
      const { rows } = await runtimeDatabase(signal).execute<{
        models: number;
        revisions: number;
        lastIndex: string | null;
      }>(inventory);
      return send(
        {
          available: true,
          models: rows[0].models,
          revisions: rows[0].revisions,
          lastIndex: rows[0].lastIndex,
        },
        "index",
        rows[0].lastIndex,
      );
    }
    if (route === "detail") {
      const key = modelId.parse(id);
      const query = detailParams.parse(input);
      const record =
        query.source === "publisher"
          ? await snapshotDetail(key, query)
          : (await runtimeDatabase(signal).execute<{ item: Detail }>(detailQuery(key, query)))
              .rows[0]?.item;
      if (!record) return failure(404);
      return send(publicDetail(record), query.source, record.observed);
    }
    const query = listParams.parse(input);
    let data: Listing | undefined;
    if (
      query.source !== "publisher" &&
      (query.source !== "auto" || process.env.DATABASE_URL || process.env.PREVIEW_DATABASE_URL)
    ) {
      data = (
        await runtimeDatabase(signal).execute<Listing>(
          collectionQuery(query, route === "monitor"),
        )
      ).rows[0];
    }
    const publisher = !data || (query.source === "auto" && !data.stats?.revisions);
    const page = publisher ? snapshots(query, data?.stats ?? null) : data!;
    const stamps = page.items.map((r) => r.observed);
    // A page is only recent when every returned release has recent source evidence.
    const asOf =
      stamps.length && stamps.every(Boolean)
        ? stamps.sort((a, b) => Date.parse(a!) - Date.parse(b!))[0]
        : null;
    return send(publicListing(page), publisher ? "publisher" : "index", asOf);
  } catch (error) {
    if (error instanceof z.ZodError) return failure(400);
    if (route === "status") return send({ available: false }, "index", null);
    return failure(signal.aborted ? 504 : 503);
  } finally {
    active--;
  }
}
