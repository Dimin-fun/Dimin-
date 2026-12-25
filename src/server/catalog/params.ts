import "server-only";
import { z } from "zod";
import { size } from "../../shared/manifest.js";
export const modelId = z
  .string()
  .max(160)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const term = z
  .string()
  .trim()
  .min(1)
  .max(256)
  .refine((s) => !/[\p{C}]/u.test(s))
  .optional();
const position = z
  .string()
  .regex(/^(0|[1-9]\d{0,4})$/)
  .transform(Number)
  .default(0);
const paging = {
  cursor: position,
  limit: z
    .string()
    .regex(/^(?:[1-9]|[1-4]\d|50)$/)
    .transform(Number)
    .default(20),
};
export const listParams = z
  .strictObject({
    ...paging,
    source: z.enum(["index", "publisher", "auto"]).default("index"),
    q: term,
    publisher: term,
    family: term,
    license: term,
    revision: term,
    status: z.enum(["Verified", "Mismatch", "Pending", "Unknown"]).optional(),
    minBytes: size.optional(),
    maxBytes: size.optional(),
    sort: z.enum(["recent", "name", "publisher", "largest", "smallest"]).default("recent"),
  })
  .refine((v) => !v.minBytes || !v.maxBytes || BigInt(v.minBytes) <= BigInt(v.maxBytes));
export const detailParams = z.strictObject({
  ...paging,
  history: position,
  version: z.union([z.uuid(), z.string().regex(/^[a-f0-9]{40}$/)]).optional(),
  source: z.enum(["index", "publisher"]).default("index"),
});
export type Filters = z.output<typeof listParams>;
export type Selection = z.output<typeof detailParams>;
