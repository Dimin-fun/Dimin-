import "server-only";
import { z } from "zod";
import { sha256 } from "../../shared/manifest.js";
import type { Detail, Listing } from "../../shared/explorer";

// Explicit output projections strip extra columns, including nested fields.
const label = z.string().min(1).max(256);
const date = z
  .string()
  .max(48)
  .refine((value) => Number.isFinite(Date.parse(value)));
const count = z.int().nonnegative();
const numeric = z.string().regex(/^\d{1,32}$/);
const https = z
  .url({ protocol: /^https$/ })
  .max(2048)
  .refine((s) => {
    const u = new URL(s);
    return !u.username && !u.password;
  });
const status = z.enum(["Verified", "Mismatch", "Pending", "Unknown"]);
const stamp = {
  version: label,
  revision: label,
  indexed: date.nullable(),
  published: date.nullable(),
};
const summary = z.object({
  ...stamp,
  id: label,
  name: label,
  publisher: label,
  source: https,
  family: label.nullable(),
  architecture: label.nullable(),
  parameters: numeric.nullable(),
  license: label.nullable(),
  observed: date.nullable(),
  bytes: numeric.nullable(),
  files: count,
  matched: count,
  pending: count,
  status,
});
const stats = z.object({
  models: count,
  revisions: count,
  files: count,
  matched: count,
  pending: count,
  lastIndex: date.nullable(),
});
const listing = z.object({
  items: z.array(summary).max(50),
  stats: stats.nullable(),
  total: count,
});
const detail = summary.extend({
  parent: label.nullable(),
  evidence: https.nullable(),
  manifest: sha256.nullable(),
  format: count.nullable(),
  anchor: z
    .object({
      network: numeric,
      transaction: label,
      contract: label,
      publisher: label,
      block: numeric,
      state: z.enum(["pending", "confirmed", "orphaned"]),
      at: date,
    })
    .nullable(),
  history: z.array(z.object(stamp)).max(50),
  versions: count,
  artifacts: z
    .array(
      z.object({
        id: label,
        path: z.string().min(1).max(1024),
        bytes: numeric,
        sha256,
        origin: label,
        status,
        reference: z.string().max(2048).nullable(),
        checked: date.nullable(),
      }),
    )
    .max(50),
});
export function publicDetail(input: unknown): Detail {
  const data = detail.safeParse(input);
  if (!data.success) throw new Error("Invalid catalog record");
  return data.data;
}
export function publicListing(input: unknown): Listing {
  const data = listing.safeParse(input);
  if (!data.success) throw new Error("Invalid catalog page");
  return data.data;
}
