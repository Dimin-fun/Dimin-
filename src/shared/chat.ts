import { z } from "zod";
export const engine = z.enum(["catalog", "ollama", "claude"]);
export const labels = {
  catalog: "Catalog interpreter",
  ollama: "Ollama",
  claude: "Anthropic Claude",
};
export const releaseKey = z
  .string()
  .regex(/^(?:publisher\.[a-z0-9-]{1,160}\.[a-f0-9]{40}|index\.[a-f0-9-]{36}\.[a-f0-9-]{36})$/);
export function token(item: { id: string; version: string; indexed: string | null }) {
  return (item.indexed ? "index" : "publisher") + "." + item.id + "." + item.version;
}
export const selections = z
  .array(releaseKey)
  .max(2)
  .refine((items) => new Set(items).size === items.length);
export const ask = z.strictObject({
  question: z.string().trim().min(1).max(2000),
  engine: engine.default("catalog"),
  selections: selections.default([]),
  localOnly: z.boolean().default(true),
  allowClaude: z.boolean().default(false),
});
const mark = z.enum(["Verified", "Unknown", "Mismatch", "Pending"]);
const text = z.string().min(1).max(256);
export const fileSchema = z.strictObject({
  path: z.string().min(1).max(1024),
  bytes: z.string().regex(/^\d{1,19}$/),
  sha256: z.string().regex(/^[\da-f]{64}$/),
  status: mark,
  origin: z.enum(["publisher", "computed", "independent"]),
});
export const sourceSchema = z.strictObject({
  key: releaseKey,
  name: text,
  publisher: text,
  revision: text,
  license: text.nullable(),
  architecture: text.nullable(),
  parameters: z
    .string()
    .regex(/^\d{1,19}$/)
    .nullable(),
  bytes: z
    .string()
    .regex(/^\d{1,32}$/)
    .nullable(),
  files: z.int().nonnegative(),
  status: mark,
  source: z
    .url({ protocol: /^https$/ })
    .max(2048)
    .refine((s) => !new URL(s).username && !new URL(s).password),
  observed: z.iso.datetime({ offset: true }).nullable(),
});
export const panel = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("comparison"),
    ids: z.tuple([releaseKey, releaseKey]).refine(([a, b]) => a !== b),
  }),
  z.strictObject({ kind: z.literal("models"), ids: z.array(releaseKey).min(1).max(6) }),
  z.strictObject({
    kind: z.literal("files"),
    ids: z.tuple([releaseKey]),
    files: z.array(fileSchema).max(8),
  }),
  z.strictObject({ kind: z.literal("verification"), ids: selections }),
]);
export const responseSchema = z
  .strictObject({
    answer: z.string().min(1).max(8192),
    engine,
    provider: z.enum(["Catalog interpreter", "Ollama", "Anthropic Claude"]),
    sourceIds: z.array(releaseKey).max(6),
    sources: z.array(sourceSchema).max(6),
    panel: panel.optional(),
    fallback: z.string().max(240).optional(),
    at: z.iso.datetime(),
  })
  .refine(
    (r) =>
      r.provider === labels[r.engine] &&
      r.sources.length === r.sourceIds.length &&
      new Set(r.sourceIds).size === r.sourceIds.length &&
      r.sources.every((s, i) => s.key === r.sourceIds[i]) &&
      (r.panel?.ids.every((id) => r.sourceIds.includes(id)) ?? true),
  );
export const packet = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("delta"), text: z.string().max(8192) }),
  z.strictObject({ type: z.literal("done"), response: responseSchema }),
]);
export const providersSchema = z.strictObject({
  catalog: z.literal(true),
  ollama: z.boolean(),
  claude: z.boolean(),
  limits: z.strictObject({ catalog: z.int(), ollama: z.int(), claude: z.int() }),
});
export type Providers = z.infer<typeof providersSchema>;
export type Engine = z.infer<typeof engine>;
export type Source = z.infer<typeof sourceSchema>;
export type Ask = z.infer<typeof ask>;
export type Reply = z.infer<typeof responseSchema>;
