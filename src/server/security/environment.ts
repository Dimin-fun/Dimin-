import "server-only";
import { z } from "zod";
import { parseOrigin } from "./schemas";

type Env = Record<string, string | undefined>;
function platformOrigin(host?: string) {
  const value = z
    .string()
    .max(253)
    .regex(/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.vercel\.app$/i)
    .safeParse(host);
  return value.success ? new URL("https://" + value.data) : undefined;
}
export function isPreview(env: Env) {
  return (
    env.VERCEL === "1" &&
    env.VERCEL_ENV === "preview" &&
    (!env.VERCEL_TARGET_ENV || env.VERCEL_TARGET_ENV === "preview")
  );
}
export function previewOrigins(env: Env) {
  return [platformOrigin(env.VERCEL_URL), platformOrigin(env.VERCEL_BRANCH_URL)].filter(
    (v): v is URL => !!v,
  );
}
export function getSiteOrigin(env: Env = process.env) {
  if (isPreview(env)) return previewOrigins(env)[0];
  const origin = parseOrigin(env.APP_ORIGIN);
  if (
    env.VERCEL_ENV === "production" &&
    (!origin ||
      origin.protocol !== "https:" ||
      ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname))
  )
    throw new Error("Production requires a public HTTPS APP_ORIGIN.");
  return origin;
}
export function deploymentOrigin(env: Env = process.env) {
  return (
    getSiteOrigin(env) ?? platformOrigin(env.VERCEL_URL) ?? new URL("http://localhost:3000")
  );
}
export function indexable(env: Env = process.env) {
  return (
    env.VERCEL === "1" &&
    env.VERCEL_ENV === "production" &&
    (!env.VERCEL_TARGET_ENV || env.VERCEL_TARGET_ENV === "production") &&
    !!getSiteOrigin(env)
  );
}
