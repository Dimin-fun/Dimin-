import "server-only";
import records from "../../config/snapshots.json";
import { branches } from "../../components/tree/TreeDataAdapter";
import { identifierOf, type Detail, type Stats, type Summary } from "../../shared/explorer";
import { manifestDigest } from "../../shared/manifest.js";
import type { Filters, Selection } from "./params";

const releases: Summary[] = records.map((r) => ({
  id: (r.publisher + "-" + r.name).toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  name: r.name,
  publisher: r.publisher,
  source: r.sourceUrl,
  family: branches.find((b) => b.revision === r.revision)?.family ?? null,
  architecture: r.architecture,
  license: r.license,
  version: r.revision,
  revision: r.revision,
  parameters: r.parameterCount,
  observed: r.observedAt,
  published: null,
  indexed: null,
  bytes: r.artifacts[0].bytes,
  files: 1,
  matched: 0,
  pending: 0,
  status: "Unknown",
}));

export function snapshots(f: Filters, stats: Stats | null) {
  const result = releases.filter((r) => {
    for (const key of ["publisher", "family", "license", "revision"] as const)
      if (f[key] && !r[key]?.toLowerCase().includes(f[key].toLowerCase())) return false;
    const fields = [identifierOf(r), r.family, r.architecture, r.license, r.revision]
      .join(" ")
      .toLowerCase();
    return (
      (!f.q ||
        f.q
          .toLowerCase()
          .split(/\s+/)
          .every((w) => fields.includes(w))) &&
      (!f.status || r.status === f.status) &&
      (!f.minBytes || BigInt(r.bytes!) >= BigInt(f.minBytes)) &&
      (!f.maxBytes || BigInt(r.bytes!) <= BigInt(f.maxBytes))
    );
  });
  result.sort((a, b) => {
    switch (f.sort) {
      case "largest":
        return Number(b.bytes) - Number(a.bytes);
      case "smallest":
        return Number(a.bytes) - Number(b.bytes);
      case "publisher":
        return a.publisher.localeCompare(b.publisher);
      case "name":
        return a.name.localeCompare(b.name);
      default:
        return b.observed!.localeCompare(a.observed!);
    }
  });
  return { items: result.slice(f.cursor, f.cursor + f.limit), total: result.length, stats };
}

export async function snapshotDetail(id: string, f: Selection): Promise<Detail | undefined> {
  const r = releases.find((x) => x.id === id && (!f.version || x.version === f.version));
  if (!r) return;
  const files = records.find((x) => x.revision === r.revision)!.artifacts;
  return {
    ...r,
    versions: 1,
    parent: null,
    evidence: null,
    anchor: null,
    format: 1,
    manifest: await manifestDigest({
      model: identifierOf(r),
      revision: r.revision,
      files,
      format: "dimin.manifest.v1",
    }),
    history: f.history
      ? []
      : [{ revision: r.revision, version: r.version, published: null, indexed: null }],
    artifacts: f.cursor
      ? []
      : files.map((file) => ({
          ...file,
          id: r.version,
          origin: "publisher",
          status: "Unknown",
          checked: null,
          reference: null,
        })),
  };
}
