import "server-only";
import { failure } from "./errors";
import { originAllowed, reserveMinute, type Scope } from "./rate";
import { registryLabels } from "../../shared/registry/result";

type Area = Scope | "health";
const slots = new Map<Area, { start: number; hits: number; active: number }>();
const ceilings = { catalog: 600, status: 240, registry: 120, chat: 120, health: 600 };

export function logRequest(scope: Area, id: string, status: number, ms: number) {
  // Construct a new event instead of serializing arbitrary request or error objects.
  console.info(
    JSON.stringify({ event: "api", scope, requestId: id, status, durationMs: Math.round(ms) }),
  );
}
export async function serve(
  request: Request,
  scope: Area,
  handler: (shared: boolean) => Promise<Response> | Response,
) {
  const start = performance.now(),
    id = crypto.randomUUID();
  const reply = (response: Response) => {
    const ref =
      response.headers
        .get("X-Request-ID")
        ?.match(/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/)?.[0] ?? id;
    response.headers.set("X-Request-ID", ref);
    if (scope === "chat" || !response.headers.has("Cache-Control"))
      response.headers.set("Cache-Control", "private, no-store");
    logRequest(scope, ref, response.status, performance.now() - start);
    return response;
  };
  const fail = (code: number) =>
    reply(
      failure(
        code,
        id,
        undefined,
        scope === "registry" ? (code === 429 ? "limited" : "invalid_request") : undefined,
      ),
    );
  const post = scope === "chat" && request.method === "POST";
  if (!post && !["GET", "HEAD"].includes(request.method)) return fail(405);
  if (!originAllowed(request)) return fail(403);
  if (
    request.url.length > 4096 ||
    (["chat", "health", "status"].includes(scope) && new URL(request.url).search)
  )
    return fail(400);
  if (post) {
    if (
      !/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(
        request.headers.get("content-type") ?? "",
      ) ||
      request.headers.has("content-encoding")
    )
      return fail(415);
    if (Number(request.headers.get("content-length")) > 32768) return fail(413);
  }
  const now = Date.now();
  const slot = slots.get(scope) ?? { start: now, hits: 0, active: 0 };
  slots.set(scope, slot);
  if (now - slot.start >= 60000) {
    slot.start = now;
    slot.hits = 0;
  }
  if (++slot.hits > ceilings[scope] || slot.active >= (scope === "chat" ? 16 : 24))
    return fail(429);
  slot.active++;
  try {
    const admission = scope === "health" ? "local" : await reserveMinute(request, scope);
    if (admission === "denied") return fail(429);
    if (request.signal.aborted) return fail(408);
    const response = await handler(admission === "shared");
    if (response.status >= 400) {
      const retry = Number(response.headers.get("Retry-After")) || undefined;
      let state: string | undefined;
      if (scope === "registry") {
        const body = await response.json();
        if (typeof body.status === "string" && Object.hasOwn(registryLabels, body.status))
          state = body.status;
      }
      return reply(failure(response.status, id, retry, state));
    }
    return reply(response);
  } catch {
    return fail(500);
  } finally {
    slot.active--;
  }
}
