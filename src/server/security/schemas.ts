import "server-only";
import { z } from "zod";

const loopback = new Set(["localhost", "127.0.0.1", "[::1]"]);
const origin = z.string().refine((value) => {
  if (!URL.canParse(value)) return false;
  const parsed = new URL(value);
  return (
    value === parsed.origin &&
    (parsed.protocol === "https:" ||
      (parsed.protocol === "http:" && loopback.has(parsed.hostname)))
  );
});

export function parseOrigin(value: string | undefined) {
  if (!value) return undefined;
  const result = origin.safeParse(value);
  if (!result.success)
    throw new Error(
      "APP_ORIGIN must be an exact HTTPS origin or local HTTP origin without a trailing slash.",
    );
  return new URL(result.data);
}

const required = z.string().trim().min(1);
const address = z.string().regex(/^0x[0-9a-fA-F]{40}$/);
const number = z
  .string()
  .regex(/^[1-9]\d*$/)
  .transform(Number)
  .pipe(z.int().positive());
// URL parsing alone permits opaque URLs and empty database hosts.
const postgres = z.url({ protocol: /^postgres(ql)?$/ }).refine((value) => {
  const url = URL.parse(value);
  return /^postgres(?:ql)?:\/\/[^/]/.test(value) && Boolean(url?.hostname);
});
const rpc = z.url().refine((value) => {
  const url = URL.parse(value);
  return (
    url &&
    !url.username &&
    !url.password &&
    !url.hash &&
    (/^https:\/\/[^/]/.test(value) ||
      (url.protocol === "http:" && url.hostname === "127.0.0.1" && value === url.origin))
  );
});
const features = {
  database: z.object({ DATABASE_URL: postgres }),
  migration: z.object({ DATABASE_URL_UNPOOLED: postgres }),
  importer: z.object({ IMPORT_DATABASE_URL: postgres }),
  claude: z.object({
    ANTHROPIC_API_KEY: required,
    ANTHROPIC_MODEL: required,
    AI_DAILY_BUDGET_CENTS: number.pipe(z.int().max(2147483647)),
    RATE_LIMIT_SECRET: z.string().trim().min(32).max(512),
  }),
  ollama: z.object({
    OLLAMA_MODEL: required,
    OLLAMA_BASE_URL: origin.refine(
      (value) => URL.canParse(value) && loopback.has(new URL(value).hostname),
    ),
  }),
  registry: z.object({
    RPC_URL: rpc,
    EXPECTED_CHAIN_ID: number,
    REGISTRY_ADDRESS: address,
    REGISTRY_PUBLISHER: address,
    REGISTRY_CODE_HASH: z.string().regex(/^0x[0-9a-fA-F]{64}$/),
  }),
};

type Env = Record<string, string | undefined>;

// Only parse a feature at its point of use. Errors must never include supplied values.
export function readFeature<K extends keyof typeof features>(
  key: K,
  env: Env,
): z.output<(typeof features)[K]> {
  if (key === "ollama" && (env.NODE_ENV !== "development" || env.VERCEL))
    throw new Error("Ollama requires local development.");
  const result = features[key].safeParse(env);
  if (!result.success) throw new Error(`Invalid ${key} configuration`);
  if (
    key === "registry" &&
    env.RPC_URL?.startsWith("http:") &&
    (env.VERCEL ||
      !["development", "test"].includes(env.NODE_ENV ?? "") ||
      env.EXPECTED_CHAIN_ID !== "31337")
  )
    throw new Error("Invalid registry configuration");
  return result.data as z.output<(typeof features)[K]>;
}

export function readModes(env: Env) {
  const mode = z.enum(["catalog", "claude", "ollama"]).safeParse(env.AI_MODE || "catalog");
  const registry = z
    .stringbool({ truthy: ["true"], falsy: ["false"] })
    .safeParse(env.REGISTRY_ENABLED || "false");
  if (!mode.success || !registry.success)
    throw new Error("Invalid AI_MODE or REGISTRY_ENABLED");
  return { ai: mode.data, registry: registry.data };
}
