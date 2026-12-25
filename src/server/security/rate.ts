import "server-only";
import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { runtimeDatabase } from "../db/client";
import { getSiteOrigin, isPreview, previewOrigins } from "./environment";

const caps = { catalog: 120, registry: 30, chat: 20, status: 60 };
export type Scope = keyof typeof caps;
type Env = Record<string, string | undefined>;
const secret = z.string().trim().min(32).max(512);
export function platformKey(
  request: Request,
  scope: Scope | "paid",
  env: Env = process.env,
  now = Date.now(),
) {
  if (env.VERCEL !== "1" || env.VERCEL_ENV !== "production" || env.NODE_ENV !== "production")
    return;
  const address = request.headers.get("x-vercel-forwarded-for");
  const key = secret.safeParse(env.RATE_LIMIT_SECRET);
  if (!address || !isIP(address) || address.includes("%") || !key.success) return;
  return createHmac("sha256", key.data)
    .update(JSON.stringify([scope, Math.floor(now / 60000), address]))
    .digest("hex");
}
export function originAllowed(request: Request, env: Env = process.env) {
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return false;
  if (!origin) return request.method !== "POST";
  try {
    if (isPreview(env)) return previewOrigins(env).some((url) => origin === url.origin);
    if (
      env.VERCEL_ENV === "preview" ||
      (env.VERCEL_TARGET_ENV && env.VERCEL_TARGET_ENV !== env.VERCEL_ENV)
    )
      return false;
    const fixed = getSiteOrigin(env);
    if (fixed) {
      if (origin === fixed.origin) return true;
      // next dev binds to 127.0.0.1 even when the local dotenv uses localhost.
      // Only allow the browser's own loopback address on the configured port.
      if (
        env.NODE_ENV !== "development" ||
        env.VERCEL ||
        env.VERCEL_ENV ||
        env.VERCEL_TARGET_ENV ||
        site !== "same-origin" ||
        fixed.protocol !== "http:" ||
        !["localhost", "127.0.0.1"].includes(fixed.hostname)
      )
        return false;
      const alias = new URL(fixed);
      alias.hostname = fixed.hostname === "localhost" ? "127.0.0.1" : "localhost";
      const target = new URL(request.url);
      return (
        origin === alias.origin &&
        request.headers.get("host") === alias.host &&
        (target.origin === fixed.origin || target.origin === alias.origin)
      );
    }
    return (
      !env.VERCEL &&
      !env.VERCEL_ENV &&
      /^http:\/\/(localhost|127\.0\.0\.1):3000$/.test(origin) &&
      ["localhost", "127.0.0.1"].includes(new URL(request.url).hostname)
    );
  } catch {
    return false;
  }
}
export async function reserveMinute(request: Request, scope: Scope) {
  const key = platformKey(request, scope);
  if (!key) return "local";
  try {
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(1600)]);
    const { rows } = await runtimeDatabase(signal).execute<{ ok: boolean }>(
      sql`select dimin.reserve_window(${key},${scope},${caps[scope]}) ok`,
    );
    if (rows[0]?.ok === true) return "shared";
    if (rows[0]?.ok === false) return "denied";
  } catch {
    /* Free paths have a separate process cap. */
  }
  return "local";
}

export async function reservePaid(request: Request, signal: AbortSignal, cents: number) {
  const subject = platformKey(request, "paid");
  if (
    !subject ||
    request.method !== "POST" ||
    !originAllowed(request) ||
    !process.env.APP_ORIGIN?.startsWith("https://")
  )
    throw new Error("Paid access disabled");
  const { rows } = await runtimeDatabase(
    AbortSignal.any([signal, AbortSignal.timeout(2500)]),
  ).execute<{ decision: string }>(sql`select dimin.admit_paid(${subject},${cents}) decision`);
  return z.enum(["allowed", "busy", "budget"]).parse(rows[0]?.decision);
}
