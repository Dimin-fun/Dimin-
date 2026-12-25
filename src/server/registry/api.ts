import "server-only";
import { z } from "zod";
import type { RegistryResult, State } from "../../shared/registry/result";
import { modelId } from "../catalog/params";
import { registryConfig } from "./config";
import { loadRelease, selection } from "./release";
import { readCommitment } from "./read";

type Cached = { expires: number; result: RegistryResult };
const headers = { "Cache-Control": "no-store" };
function error(status: State, code: number) {
  return Response.json(
    { status },
    { status: code, headers: code === 429 ? { ...headers, "Retry-After": "60" } : headers },
  );
}

export function createRegistryEndpoint(env: Record<string, string | undefined>) {
  const cache = new Map<string, Cached>();
  let count = 0,
    active = 0,
    reset = 0;
  return async function registryResponse(request: Request, id: string) {
    const now = Date.now();
    if (now >= reset) {
      count = 0;
      reset = now + 60000;
    }
    if (++count > 120 || active >= 6) return error("limited", 429);
    if (request.url.length > 512 || !modelId.safeParse(id).success)
      return error("invalid_request", 400);
    const params = new URL(request.url).searchParams;
    const parsed = selection.safeParse(Object.fromEntries(params));
    if (!parsed.success || new Set(params.keys()).size !== params.size)
      return error("invalid_request", 400);
    let config;
    try {
      config = registryConfig(env);
    } catch {
      return error("invalid_configuration", 503);
    }
    if (!config) return Response.json({ status: "disabled" }, { headers });
    const query = parsed.data;
    const key = JSON.stringify([config, id, query]);
    const cached = cache.get(key);
    if (cached && cached.expires > now) return Response.json(cached.result, { headers });
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(6000)]);
    active++;
    try {
      signal.throwIfAborted();
      const release = await loadRelease(id, query, signal);
      if (!release) return error("missing_manifest", 404);
      const result = await readCommitment(config, release, signal);
      if (result.status === "unavailable") return error("unavailable", 503);
      result.checkedAt = new Date().toISOString();
      if (result.evidence) {
        if (cache.size >= 128) cache.delete(cache.keys().next().value!);
        cache.set(key, { result, expires: Date.now() + 10000 });
      }
      return Response.json(result, { headers });
    } catch (e) {
      return e instanceof z.ZodError
        ? error("missing_manifest", 422)
        : error("catalog_unavailable", 503);
    } finally {
      active--;
    }
  };
}
export const registryResponse = createRegistryEndpoint(process.env);
