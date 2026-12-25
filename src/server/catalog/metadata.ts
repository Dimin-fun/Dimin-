import { readJson } from "../../shared/readJson.ts";
import "server-only";
import { readFileSync } from "node:fs";
import { z } from "zod";
import {
  identifier,
  distinctPaths,
  manifestDigest,
  portablePath,
  revision,
  sha256,
  size,
} from "../../shared/manifest.js";
import { releaseInput } from "../db/repositories/import.ts";

const allowed = z
  .array(z.string())
  .parse(
    JSON.parse(
      readFileSync(new URL("../../../tools/catalog/sources.json", import.meta.url), "utf8"),
    ),
  );
const label = z
  .string()
  .min(1)
  .max(256)
  .refine((v) => v.trim() === v && !/\p{C}/u.test(v));
const metadata = z
  .strictObject({
    format: z.literal("dimin.metadata.v1"),
    name: identifier,
    publisher: identifier,
    revision,
    sourceUrl: z.url(),
    license: label.nullable(),
    architecture: label.nullable(),
    parameterCount: size.nullable(),
    observedAt: z.iso.datetime({ precision: 0 }),
    artifacts: z
      .array(
        z.strictObject({
          path: portablePath,
          bytes: size.nullable(),
          sha256: sha256.nullable(),
        }),
      )
      .min(1)
      .max(1000)
      .refine((files) => distinctPaths(files.map((f) => f.path))),
  })
  .refine((data) => {
    const model = data.publisher + "/" + data.name;
    return (
      allowed.includes(model) &&
      data.sourceUrl === "https://huggingface.co/" + model + "/tree/" + data.revision
    );
  });

export const limit = 2 * 1024 * 1024;
export function parseMetadata(bytes: Uint8Array) {
  if (bytes.byteLength > limit) throw new Error("Oversized metadata");
  const value = readJson(bytes);
  if (
    value &&
    typeof value === "object" &&
    "artifacts" in value &&
    Array.isArray(value.artifacts) &&
    value.artifacts.length > 1000
  )
    throw new Error("Metadata exceeds 1000 artifacts");
  return metadata.parse(value);
}

export async function prepareImport(bytes: Uint8Array) {
  const record = parseMetadata(bytes);
  const {
    name,
    publisher,
    revision,
    license,
    architecture,
    artifacts,
    sourceUrl,
    observedAt,
    parameterCount,
  } = record;
  const model = publisher + "/" + name;
  if (artifacts.some((file) => file.bytes === null || file.sha256 === null))
    throw new Error("Unknown artifact size or digest");
  const digest = await manifestDigest({
    format: "dimin.manifest.v1",
    model,
    revision,
    files: artifacts,
  });
  const slug = model
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-$/, "");
  const release = releaseInput.parse({
    publisher: { name: publisher, sourceUrl: "https://huggingface.co/" + publisher },
    model: {
      slug,
      name,
      sourceUrl: "https://huggingface.co/" + model,
      license,
      architecture,
      family: null,
    },
    upstreamRevision: revision,
    parent: null,
    publishedAt: null,
    observation: { at: observedAt, sourceUrl, parameterCount },
    artifacts: artifacts.map((file) => ({
      relativePath: file.path,
      sha256: file.sha256,
      bytes: file.bytes,
      digestSource: "publisher",
    })),
    manifest: { formatVersion: 1, digest },
  });
  return { record, release, digest };
}

export type Prepared = Awaited<ReturnType<typeof prepareImport>>;
export function confirmEvidence(input: Prepared, latest: Prepared) {
  const a = input.record,
    b = latest.record;
  if (
    input.digest !== latest.digest ||
    a.sourceUrl !== b.sourceUrl ||
    a.license !== b.license ||
    a.architecture !== b.architecture ||
    a.parameterCount !== b.parameterCount ||
    Date.parse(a.observedAt) > Date.parse(b.observedAt)
  )
    throw new Error("Source evidence differs");
}
