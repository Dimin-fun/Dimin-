import "server-only";
import { z } from "zod";

const roles = {
  runtime: ["DATABASE_URL", "dimin_runtime"],
  migration: ["DATABASE_URL_UNPOOLED", "dimin_migrator"],
  importer: ["IMPORT_DATABASE_URL", "dimin_importer"],
} as const;
type Env = Record<string, string | undefined>;
export type Purpose = keyof typeof roles;
const neonUrl = z.url({
  protocol: /^postgres(ql)?$/,
  hostname: /^ep-[a-z0-9-]+(?:[.][a-z0-9-]+)+[.]neon[.]tech$/,
});

function checkedUrl(purpose: Purpose, key: string, database: string, env: Env) {
  const user = roles[purpose][1];

  const checked = neonUrl.safeParse(env[key]);
  const invalid = new Error("Restricted Neon configuration required for " + key);
  if (!checked.success) throw invalid;
  const u = new URL(checked.data);
  const pooled = u.hostname.split(".")[0].endsWith("-pooler");
  const params = u.searchParams;
  if (
    u.username !== user ||
    !u.password ||
    u.hash ||
    (u.port && u.port !== "5432") ||
    u.pathname !== "/" + database ||
    (purpose === "migration" ? pooled : !pooled) ||
    !["require", "verify-full"].includes(params.get("sslmode") ?? "") ||
    (params.has("channel_binding") && params.get("channel_binding") !== "require") ||
    [...params.keys()].some(
      (k) => !["sslmode", "channel_binding"].includes(k) || params.getAll(k).length !== 1,
    )
  )
    throw invalid;
  return u;
}
export function connection(purpose: Purpose, env: Env = process.env) {
  const key = roles[purpose][0];
  if (!env.VERCEL && !env.VERCEL_ENV && !env.VERCEL_TARGET_ENV)
    return checkedUrl(purpose, key, "dimin_dev", env);
  if (
    purpose === "runtime" &&
    (!env.VERCEL_TARGET_ENV || env.VERCEL_TARGET_ENV === env.VERCEL_ENV)
  ) {
    if (env.VERCEL_ENV === "production" && !env.PREVIEW_DATABASE_URL)
      return checkedUrl(purpose, key, "dimin_prod", env);
    if (env.VERCEL === "1" && env.VERCEL_ENV === "preview" && !env.DATABASE_URL)
      return checkedUrl(purpose, "PREVIEW_DATABASE_URL", "dimin_preview", env);
  }
  throw new Error("Database access disabled for this deployment");
}
export function releaseTarget(args: string[], env: Env = process.env) {
  const [stage, host, confirm] = args;
  if (
    args.length !== 3 ||
    !["preview", "production"].includes(stage) ||
    confirm !== "--apply" ||
    env.VERCEL ||
    env.VERCEL_ENV ||
    env.VERCEL_TARGET_ENV ||
    env.DATABASE_URL ||
    env.PREVIEW_DATABASE_URL ||
    env.IMPORT_DATABASE_URL
  )
    throw new Error("Use an isolated migration session and confirm the target.");
  const url = checkedUrl(
    "migration",
    "DATABASE_URL_UNPOOLED",
    stage === "production" ? "dimin_prod" : "dimin_preview",
    env,
  );
  if (url.hostname !== host) throw new Error("Confirm the direct endpoint.");
  return url;
}
export function migrationTarget(host: string | undefined, env: Env = process.env) {
  const target = connection("migration", env);
  if (!host || target.hostname !== host)
    throw new Error("Confirm the exact development endpoint");
  for (const role of ["runtime", "importer"] as const) {
    if (env[roles[role][0]] && connection(role, env).hostname.replace("-pooler.", ".") !== host)
      throw new Error("Database endpoints differ");
  }
  return target;
}
