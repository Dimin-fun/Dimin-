import { test, expect } from "./fixtures";
test("documents use unique script nonces and enforced browser policies", async ({
  page,
  request,
}) => {
  const doc = await page.goto("/");
  const headers = doc!.headers();
  const csp = headers["content-security-policy"];
  const nonce = csp.match(/'nonce-([^']+)'/)?.[1];
  expect(nonce).toBeTruthy();
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).toContain("worker-src 'self'");
  expect(csp).not.toContain("unsafe-eval");
  expect(csp.split(";").find((rule) => rule.trim().startsWith("script-src "))).not.toContain(
    "unsafe-inline",
  );
  expect(headers["referrer-policy"]).toBe("no-referrer");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["permissions-policy"]).toContain("microphone=()");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["strict-transport-security"]).toBeUndefined();
  expect(
    await page
      .locator("script[nonce]")
      .first()
      .evaluate((el) => (el as HTMLScriptElement).nonce),
  ).toBe(nonce);
  const another = await request.get("/");
  expect(another.headers()["content-security-policy"]).not.toContain(nonce!);
  expect(another.headers()["cache-control"]).toContain("no-store");
});
test("the API rejects invalid origins, methods, content and sizes with safe errors", async ({
  request,
  baseURL,
}) => {
  const origin = baseURL!;
  const json = { "content-type": "application/json", origin };
  const calls = [
    [403, await request.post("/api/chat", { data: { question: "private" } })],
    [
      403,
      await request.post("/api/chat", {
        headers: { ...json, origin: "https://other.invalid" },
        data: { question: "private" },
      }),
    ],
    [413, await request.post("/api/chat", { headers: json, data: "x".repeat(32769) })],
    [
      415,
      await request.post("/api/chat", {
        headers: { origin, "content-type": "text/plain" },
        data: "private",
      }),
    ],
    [
      400,
      await request.post("/api/chat", {
        headers: json,
        data: { question: "private", tool: "private" },
      }),
    ],
    [405, await request.put("/api/models")],
    [400, await request.get("/api/status/database?extra=private")],
    [400, await request.get("/api/models?limit=1&limit=2")],
    [400, await request.get("/api/health?probe=private")],
  ] as const;
  for (const [status, response] of calls) {
    expect(response.status()).toBe(status);
    const body = await response.json();
    expect(body.requestId).toMatch(/^[a-f0-9-]{36}$/);
    expect(body.requestId).toBe(response.headers()["x-request-id"]);
    expect(body.error.code).toBeTruthy();
    expect(body.error.message).toBeTruthy();
    expect(response.headers()["cache-control"]).toContain("no-store");
    expect(response.headers()["access-control-allow-origin"]).toBeUndefined();
    expect(JSON.stringify(body)).not.toMatch(/private|stack|other\.invalid/);
  }
});
test("production static bundles exclude server configuration and source maps", async () => {
  const { readdirSync, readFileSync } = await import("node:fs");
  const { join } = await import("node:path");
  const dir = ".next/static";
  const assets = readdirSync(dir, { recursive: true, encoding: "utf8" });
  expect(assets.filter((path) => path.endsWith(".map"))).toHaveLength(0);
  const scripts = assets.filter((path) => path.endsWith(".js"));
  expect(scripts.length).toBeGreaterThan(0);
  const markers =
    /ANTHROPIC_API_KEY|RATE_LIMIT_SECRET|AI_DAILY_BUDGET_CENTS|DATABASE_URL|OLLAMA_BASE_URL|REGISTRY_CODE_HASH|admit_paid/;
  expect(scripts.filter((path) => markers.test(readFileSync(join(dir, path), "utf8")))).toEqual(
    [],
  );
});
