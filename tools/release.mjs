// Local release gate. Only loopback requests are made and inherited service
// credentials are replaced before Next can load developer dotenv files.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { parseEnv } from "node:util";
import { setTimeout as delay } from "node:timers/promises";
import { registryCodeHash } from "../src/shared/registry/contract.ts";

const read = (file) => readFileSync(file, "utf8");
const template = parseEnv(read(".env.example"));
assert.ok(
  Object.values(template).every((value) => value === ""),
  "The test environment template must be blank",
);
const entries = JSON.parse(read(".next/server/app-paths-manifest.json"));
const paths = [
  "/page",
  "/library/page",
  "/library/[id]/page",
  "/monitor/page",
  "/verify/page",
  "/workspace/page",
  "/docs/page",
  "/docs/brand/page",
  "/privacy/page",
  "/status/page",
  "/_not-found/page",
  "/_global-error/page",
  "/sitemap.xml/route",
  "/robots.txt/route",
];
for (const route of paths) assert.ok(entries[route], route);
const apis = [
  "chat",
  "health",
  "models",
  "models/[id]",
  "monitor",
  "registry/[id]",
  "status",
  "status/database",
];
for (const api of apis) {
  assert.ok(entries["/api/" + api + "/route"], api);
  assert.match(read("src/app/api/" + api + "/route.ts"), /export const runtime = "nodejs"/);
}
const files = readdirSync(".next/server", { recursive: true }).map((f) =>
  resolve(".next/server", f),
);
const traces = [
  ...files.filter((f) => f.endsWith(".nft.json")),
  resolve(".next/next-server.js.nft.json"),
];
for (const file of traces) {
  for (const part of JSON.parse(read(file)).files) {
    const path = relative(".", resolve(dirname(file), part)).replaceAll("\\", "/");
    assert.doesNotMatch(
      path,
      /^(?:\.env|(?:docs|tests|tools|brief|assets|contracts|db\/migrations|screenshots|coverage|test-results)\/)|\.(?:pem|key|py|pyc|log|gguf|safetensors)$/i,
    );
  }
}
assert.ok(
  files.some((f) => f.endsWith(".js") && read(f).includes(registryCodeHash)),
  "Missing compiled registry code hash",
);
assert.ok(
  files.some((f) => f.endsWith(".js") && read(f).includes("ZeroManifestDigest")),
  "Missing compiled registry ABI",
);
console.log(
  paths.length,
  "page and metadata entries,",
  apis.length,
  "Node APIs,",
  traces.length,
  "traces and registry artifacts checked.",
);

async function check(stage, port) {
  const production = stage === "production";
  const host = "dimin-local-check.vercel.app";
  const origin = production ? "https://dimin.example" : "https://" + host;
  const local = "http://127.0.0.1:" + port;
  const env = {
    ...template,
    PATH: process.env.PATH,
    SystemRoot: process.env.SystemRoot,
    TEMP: process.env.TEMP,
    TMP: process.env.TMP,
    HOME: process.env.HOME,
    USERPROFILE: process.env.USERPROFILE,
    NODE_ENV: "production",
    VERCEL: "1",
    VERCEL_ENV: stage,
    VERCEL_TARGET_ENV: stage,
    VERCEL_URL: host,
    NEXT_PUBLIC_VERCEL_ENV: stage,
    APP_ORIGIN: production ? origin : "",
    AI_MODE: "catalog",
    REGISTRY_ENABLED: "false",
  };
  const server = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(port)],
    { env, windowsHide: true, stdio: ["ignore", "pipe", "inherit"] },
  );
  let ready = false;
  server.stdout.on("data", (chunk) => {
    if (chunk.toString().includes("Ready in")) ready = true;
  });
  const request = (path, options = {}) =>
    fetch(local + path, { redirect: "error", signal: AbortSignal.timeout(20000), ...options });
  try {
    for (let i = 0; i < 150 && !ready && server.exitCode === null; i++) await delay(200);
    assert.ok(ready && server.exitCode === null, "Test server did not start on its own port");
    const page = await request("/docs?filter=private");
    assert.equal(page.status, 200);
    assert.match(page.headers.get("content-security-policy") || "", /strict-dynamic/);
    const html = await page.text();
    assert.ok(html.includes('rel="canonical" href="' + origin + '/docs"'));
    assert.ok(html.includes('property="og:image" content="' + origin + '/brand/square.png"'));
    assert.ok(
      html.includes(
        'name="robots" content="' + (production ? "index" : "noindex") + ', follow"',
      ),
    );
    const robots = await (await request("/robots.txt")).text();
    const map = await (await request("/sitemap.xml")).text();
    if (production) {
      assert.ok(robots.includes(origin + "/sitemap.xml"));
      assert.equal(map.split("<loc>").length - 1, 7);
      assert.ok(map.includes("<loc>" + origin + "/docs</loc>"));
    } else {
      assert.match(robots, /Disallow: \/\s*$/);
      assert.ok(!map.includes("<loc>"));
    }
    assert.equal((await request("/missing-release")).status, 404);
    assert.equal((await request("/api/models")).status, 503);
    assert.equal((await request("/api/models?source=publisher")).status, 200);
    assert.equal((await (await request("/api/status/database")).json()).available, false);
    assert.equal((await (await request("/api/registry/check")).json()).status, "disabled");
    const chat = await (await request("/api/chat")).json();
    assert.ok(chat.catalog && !chat.claude && !chat.ollama);
    const ask = (site) =>
      request("/api/chat", {
        method: "POST",
        headers: { Origin: site, "Content-Type": "application/json" },
        body: JSON.stringify({ question: "Search Qwen", engine: "catalog", localOnly: true }),
      });
    assert.equal((await ask("https://other.invalid")).status, 403);
    assert.equal((await ask(origin)).status, 200);
    console.log(stage, "local simulation passed");
  } finally {
    if (server.exitCode === null && server.signalCode === null) {
      const exited = once(server, "exit");
      server.kill();
      await exited;
    }
  }
}
await check("preview", 3126);
await check("production", 3127);
