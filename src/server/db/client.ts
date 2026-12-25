import "server-only";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { connection } from "./config.ts";

// Each request gets its own timeout. No WebSocket or client pool outlives a function.
export function runtimeDatabase(signal?: AbortSignal) {
  const client = neon(connection("runtime").href, {
    fetchOptions: { signal: signal ?? AbortSignal.timeout(4500), cache: "no-store" },
  });
  return drizzle(client);
}
