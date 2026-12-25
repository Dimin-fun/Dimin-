import { it, expect, vi, afterEach } from "vitest";
import { originAllowed, platformKey, reservePaid } from "../../src/server/security/rate";
import { serve } from "../../src/server/security/api";
import * as health from "../../src/server/db/health";
import { capabilities, chat } from "../../src/server/ai/chat";
import { boundedProvider, readQuestion } from "../../src/server/security/body";
import { publicDetail } from "../../src/server/catalog/public";
import { snapshotDetail } from "../../src/server/catalog/snapshots";
import * as db from "../../src/server/db/client";
import * as limits from "../../src/server/security/rate";
import { readFileSync } from "node:fs";

const origin = "https://dimin.example";
const identity = { "x-vercel-forwarded-for": "192.0.2.1" };
const env = {
  VERCEL: "1",
  VERCEL_ENV: "production",
  NODE_ENV: "production",
  RATE_LIMIT_SECRET: "private".repeat(6),
  APP_ORIGIN: origin,
};
function request(
  extra: Record<string, string> = {},
  body = '{"question":"A private question"}',
) {
  return new Request(origin + "/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json", origin, ...extra },
    body,
  });
}
function configured() {
  for (const [key, value] of Object.entries({
    ...env,
    AI_MODE: "claude",
    ANTHROPIC_MODEL: "claude-sonnet-4-6",
    AI_DAILY_BUDGET_CENTS: "60",
    ANTHROPIC_API_KEY: "test-private-key",
  }))
    vi.stubEnv(key, value);
}
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("pins origin independently of client-supplied routing headers", () => {
  expect(originAllowed(request(), env)).toBe(true);
  expect(originAllowed(request({ origin: "null" }), env)).toBe(false);
  expect(
    originAllowed(
      request({
        origin: "https://other.example",
        host: "other.example",
        "sec-fetch-site": "same-origin",
      }),
      env,
    ),
  ).toBe(false);
  expect(originAllowed(request({ "sec-fetch-site": "cross-site" }), env)).toBe(false);
  expect(originAllowed(new Request(origin, { method: "POST" }), env)).toBe(false);
});
it("allows the dev loopback alias only on the same browser host and port", () => {
  const local = { NODE_ENV: "development", APP_ORIGIN: "http://localhost:3000" };
  const post = (
    host = "127.0.0.1:3000",
    site = "same-origin",
    source = "http://127.0.0.1:3000",
  ) =>
    new Request("http://localhost:3000/api/chat", {
      method: "POST",
      headers: { host, origin: source, "sec-fetch-site": site },
    });
  expect(originAllowed(post(), local)).toBe(true);
  expect(
    originAllowed(post("localhost:3000", "same-origin", local.APP_ORIGIN), {
      ...local,
      APP_ORIGIN: "http://127.0.0.1:3000",
    }),
  ).toBe(true);
  expect(originAllowed(post("localhost:3000"), local)).toBe(false);
  expect(originAllowed(post("127.0.0.1:3000", "cross-site"), local)).toBe(false);
  expect(
    originAllowed(post("127.0.0.1:4000", "same-origin", "http://127.0.0.1:4000"), local),
  ).toBe(false);
  expect(originAllowed(post(), { ...local, NODE_ENV: "production" })).toBe(false);
  expect(originAllowed(post(), { ...local, VERCEL: "1" })).toBe(false);
  expect(originAllowed(post(), { ...local, APP_ORIGIN: origin })).toBe(false);
});
it("identifies platform traffic only, rotates pseudonyms and isolates buckets", () => {
  const key = platformKey(request(identity), "chat", env, 1);
  expect(key).toMatch(/^[a-f0-9]{64}$/);
  expect(platformKey(request(identity), "chat", env, 60001)).not.toBe(key);
  expect(platformKey(request(identity), "registry", env, 1)).not.toBe(key);
  expect(platformKey(request({ "x-forwarded-for": "192.0.2.1" }), "chat", env)).toBeUndefined();
  expect(
    platformKey(request(identity), "chat", { ...env, VERCEL_ENV: "preview" }),
  ).toBeUndefined();
  expect(
    platformKey(request({ "x-vercel-forwarded-for": "192.0.2.1, 192.0.2.2" }), "chat", env),
  ).toBeUndefined();
});
it("never passes raw exceptions, URLs or user inputs to response or operational logs", async () => {
  configured();
  const logs = vi.spyOn(console, "info").mockImplementation(() => {});
  const response = await serve(request(), "chat", () => {
    throw new Error("test-private-key https://dimin.example A private question");
  });
  const json = await response.json();
  expect(response.status).toBe(500);
  expect(json.requestId).toBe(response.headers.get("X-Request-ID"));
  expect(json.error.code).toBe("INTERNAL_ERROR");
  expect(logs).toHaveBeenCalledOnce();
  expect(JSON.stringify([json, logs.mock.calls])).not.toMatch(
    /private|example|question|stack/i,
  );
});
it("enforces byte limits on real streams and rejects duplicated or malformed keys", async () => {
  await expect(
    readQuestion(request({}, '{"question":"one","que\\u0073tion":"two"}')),
  ).rejects.toThrow();
  await expect(readQuestion(request({}, '{"question":'))).rejects.toThrow();
  await expect(readQuestion(request({}, " ".repeat(32769)))).rejects.toMatchObject({
    status: 413,
  });
  await expect(boundedProvider(new Response("12345"), 4).text()).rejects.toThrow();
});
it("keeps free answers working when either counter fails and refuses untrusted admission results", async () => {
  configured();
  vi.spyOn(console, "info").mockImplementation(() => {});
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  const open = vi.spyOn(db, "runtimeDatabase").mockImplementation(() => {
    throw new Error("fixture offline");
  });
  const paid = () =>
    request(
      identity,
      JSON.stringify({
        question: "Search Qwen",
        localOnly: false,
        allowClaude: true,
        engine: "claude",
      }),
    );
  for (const shared of [false, true]) {
    const response = shared
      ? await chat(paid(), true)
      : await serve(paid(), "chat", (allowed) => chat(paid(), allowed));
    const reply = await response.json();
    expect(reply.engine).toBe("catalog");
    expect(reply.fallback).toContain("Budget check unavailable");
  }
  open.mockReturnValue({
    execute: async () => ({ rows: [{ decision: "unknown" }] }),
  } as unknown as ReturnType<typeof db.runtimeDatabase>);
  await expect(reservePaid(paid(), new AbortController().signal, 60)).rejects.toThrow();
  expect(fetcher).not.toHaveBeenCalled();
});
it("rejects exhausted shared windows before starting any work", async () => {
  configured();
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(limits, "reserveMinute").mockResolvedValue("denied");
  const handler = vi.fn();
  const response = await serve(request(identity), "chat", handler);
  expect(response.status).toBe(429);
  expect(response.headers.get("Retry-After")).toBe("60");
  expect((await response.json()).error.retryable).toBe(true);
  expect(handler).not.toHaveBeenCalled();
});
it("projects public records and rejects untrusted link schemes", async () => {
  const snapshot = await snapshotDetail("qwen-qwen2-5-0-5b-instruct", {
    source: "publisher",
    cursor: 0,
    history: 0,
    limit: 1,
  });
  const item = publicDetail({
    ...snapshot,
    secret: "hidden",
    artifacts: snapshot!.artifacts.map((file) => ({ ...file, secret: "hidden" })),
  });
  expect(JSON.stringify(item)).not.toContain("hidden");
  expect(() => publicDetail({ ...item, source: "data:text/plain,unsafe" })).toThrow();
});
it("keeps public build settings and the example environment free of browser credentials", () => {
  const config = readFileSync("next.config.mjs", "utf8");
  expect(config).toContain("checkBuildEnvironment(process.env)");
  expect(readFileSync("release-env.mjs", "utf8")).toContain("NEXT_PUBLIC_");
  expect(readFileSync(".env.example", "utf8")).not.toContain("NEXT_PUBLIC_");
});

it("does not advertise paid inference on a pre-0003 schema or consume a paid slot during discovery", async () => {
  configured();
  const probe = vi.spyOn(health, "databaseHealth").mockResolvedValue({ available: false });
  const spend = vi.spyOn(limits, "reservePaid");
  const req = new Request(origin + "/api/chat");
  expect(await (await capabilities(req, false)).json()).toMatchObject({ claude: false });
  expect(probe).not.toHaveBeenCalled();
  expect(await (await capabilities(req, true)).json()).toMatchObject({
    claude: false,
    limits: { claude: 0 },
  });
  probe.mockResolvedValue({ available: true });
  expect(await (await capabilities(req, true)).json()).toMatchObject({
    claude: true,
    limits: { claude: 3 },
  });
  expect(spend).not.toHaveBeenCalled();
});
