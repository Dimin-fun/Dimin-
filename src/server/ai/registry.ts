import "server-only";
import { publicDetail } from "../catalog/public";
import { z } from "zod";
import { type Summary, type Detail } from "../../shared/explorer";
import {
  fileSchema,
  sourceSchema,
  releaseKey,
  token,
  selections,
  type Source,
} from "../../shared/chat";
import { runtimeDatabase } from "../db/client";
import { detailQuery } from "../db/queries/explorer";
import { detailParams, listParams } from "../catalog/params";
import { snapshots, snapshotDetail } from "../catalog/snapshots";
import { sizeText } from "../../shared/explorer";

function tool<I extends z.ZodType, O extends z.ZodType>(
  input: I,
  output: O,
  run: (args: z.output<I>) => Promise<unknown>,
) {
  return async (args: unknown): Promise<z.output<O>> =>
    output.parse(await run(input.parse(args)));
}
export function publicSource(row: Summary): Source {
  const {
    name,
    publisher,
    revision,
    architecture,
    license,
    parameters,
    bytes,
    files,
    status,
    source,
    observed,
  } = row;
  return sourceSchema.parse({
    key: token(row),
    name,
    publisher,
    revision,
    architecture,
    license,
    parameters,
    bytes,
    files,
    status,
    source,
    observed,
  });
}
export const integrity =
  "SHA-256 gives a file a fingerprint. Compare the exact bytes with the publisher’s digest for the same path and revision. A match establishes agreement with that reference. It cannot establish safety, quality, authorship or license rights. A manifest covers a list of files. A registry entry records a commitment to it.";
export function registry(signal: AbortSignal) {
  // The interpreter alone routes tools. A model never chooses a host, query, tool or source ID.
  const records = new Map<string, Promise<Detail>>();
  async function read(key: string) {
    signal.throwIfAborted();
    const [source, id, version] = key.split(".");
    const f = detailParams.parse({ source, version, limit: "8" });
    const item =
      source === "publisher"
        ? await snapshotDetail(id, f)
        : (
            await runtimeDatabase(
              AbortSignal.any([signal, AbortSignal.timeout(4500)]),
            ).execute<{ item: Detail }>(detailQuery(id, f))
          ).rows[0]?.item;
    if (!item || token(item) !== key) throw new Error("Missing catalog record");
    return publicDetail(item);
  }
  function detail(key: string) {
    if (!records.has(key)) records.set(key, read(key));
    return records.get(key)!;
  }
  const byKey = z.strictObject({ key: releaseKey });
  const list = z.array(sourceSchema).max(6);
  return Object.freeze({
    lookupModel: tool(z.strictObject({ q: z.string().max(256) }), list, async ({ q }) => {
      const page = snapshots(listParams.parse({ q: q.trim() || undefined, limit: "6" }), null);
      return page.items.map(publicSource);
    }),
    getPublishedSources: tool(z.strictObject({ ids: selections }), list, async ({ ids }) =>
      Promise.all(ids.map(async (key) => publicSource(await detail(key)))),
    ),
    compareRevisions: tool(
      z.strictObject({ ids: selections.refine((a) => a.length === 2) }),
      z.strictObject({
        rows: z.tuple([sourceSchema, sourceSchema]),
        text: z.string().max(1500),
      }),
      async ({ ids }) => {
        const rows = await Promise.all(ids.map(async (id) => publicSource(await detail(id))));
        const [left, right] = rows;
        const difference =
          left.bytes !== null && right.bytes !== null
            ? BigInt(left.bytes) - BigInt(right.bytes)
            : null;
        const text =
          difference === null
            ? "A size comparison needs both file totals."
            : difference === 0n
              ? "Listed files have equal totals."
              : (difference > 0n ? left : right).name +
                " has " +
                sizeText(String(difference < 0n ? -difference : difference)) +
                " more in listed files. Size alone cannot tell you which model performs better.";
        return { rows, text };
      },
    ),
    getArtifacts: tool(byKey, z.array(fileSchema).max(8), async ({ key }) =>
      (await detail(key)).artifacts.map(({ path, bytes, sha256, status, origin }) => ({
        path,
        bytes,
        sha256,
        status,
        origin,
      })),
    ),
    explainVerification: tool(
      z.strictObject({ ids: selections }),
      z.string().max(1500),
      async ({ ids }) => {
        const notes = await Promise.all(
          ids.map(async (key) => {
            const r = publicSource(await detail(key));
            return r.name + " · " + r.status + ".";
          }),
        );
        return [integrity, ...notes].join(" ");
      },
    ),
  });
}
