import { z } from "zod";

export const size = z
  .string()
  .regex(/^(0|[1-9][0-9]{0,18})$/, { abort: true })
  .refine((value) => BigInt(value) <= 9223372036854775807n);
export const sha256 = z.string().regex(/^[a-f0-9]{64}$/);
export const revision = z.string().regex(/^[a-f0-9]{40}$/);
export const identifier = z
  .string()
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,119}$/)
  .refine((v) => !v.endsWith("."));
export const portablePath = z
  .string()
  .max(1024, { abort: true })
  .refine((name) =>
    name
      .split("/")
      .every(
        (part) =>
          /^[a-zA-Z0-9._-]{1,120}$/.test(part) &&
          !part.endsWith(".") &&
          !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i.test(part),
      ),
  );

/** Sort with a trailing slash so duplicates and file/directory conflicts are adjacent.
 * @param {string[]} names */
export function distinctPaths(names) {
  const ordered = names.map((name) => name.toLowerCase() + "/").sort();
  return ordered.every((name, i) => i === 0 || !name.startsWith(ordered[i - 1]));
}

// The schema emits the exact key order required by the v1 ASCII contract.
const manifest = z.strictObject({
  files: z
    .array(z.strictObject({ bytes: size, path: portablePath, sha256 }))
    .min(1)
    .max(1000)
    .refine((files) => distinctPaths(files.map((f) => f.path))),
  format: z.literal("dimin.manifest.v1"),
  model: z
    .string()
    .refine((value) => z.tuple([identifier, identifier]).safeParse(value.split("/")).success),
  revision,
});

/** @param {unknown} input */
export function canonicalManifest(input) {
  if (
    input &&
    typeof input === "object" &&
    "files" in input &&
    Array.isArray(input.files) &&
    input.files.length > 1000
  )
    throw new Error("Manifest exceeds 1000 files");
  const data = manifest.parse(input);
  data.files.sort((a, b) => (a.path < b.path ? -1 : 1));
  return new TextEncoder().encode(JSON.stringify(data));
}

/** @param {unknown} input */
export async function manifestDigest(input) {
  const hash = await crypto.subtle.digest("SHA-256", canonicalManifest(input));
  return Array.from(new Uint8Array(hash), (value) => value.toString(16).padStart(2, "0")).join(
    "",
  );
}
