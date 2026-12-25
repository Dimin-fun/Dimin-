import { afterEach, expect, it, vi } from "vitest";
import { registryCodeHash } from "../../src/shared/registry/contract";
import { registryConfig } from "../../src/server/registry/config";
import { createRegistryEndpoint } from "../../src/server/registry/api";
import { deriveReleaseId, loadRelease } from "../../src/server/registry/release";

const id = "qwen-qwen2-5-0-5b-instruct";
const revision = "7ae557604adf67be50417f59c2c2f167def9a775";
const env = {
  REGISTRY_ENABLED: "true",
  REGISTRY_ADDRESS: "0x" + "ab".repeat(20),
  REGISTRY_PUBLISHER: "0x" + "cd".repeat(20),
  REGISTRY_CODE_HASH: registryCodeHash,
  REGISTRY_PUBLISHER_NAME: "Qwen",
  EXPECTED_CHAIN_ID: "31337",
  RPC_URL: "http://127.0.0.1:8545",
  NODE_ENV: "test",
};
const request = (params = "source=publisher") =>
  new Request("http://localhost/api/registry/" + id + "?" + params);
afterEach(() => vi.unstubAllGlobals());

it("agrees with the Solidity release ID vector and binds the canonical manifest", async () => {
  const hash = deriveReleaseId(id, revision);
  expect(hash).toBe("0x9afd8d363e5ccf768a606e9c78e5f823e56dd2cc4f680583afdcd59d400e9335");
  expect(deriveReleaseId(id + "-other", revision)).not.toBe(hash);
  const release = await loadRelease(
    id,
    { source: "publisher", version: revision },
    new AbortController().signal,
  );
  expect(release).toEqual({
    publisher: "Qwen",
    releaseId: hash,
    digest: "ae6c3a782d319270a7b36bef5be9fa9de91a3cdb9a3e5a6bb8bb65ea924c625a",
  });
});

it("fails closed on incomplete trust or invalid network settings", () => {
  expect(registryConfig({})).toBeNull();
  expect(registryConfig(env)?.confirmations).toBe(3);
  for (const changes of [
    { NODE_ENV: "production" },
    { VERCEL: "1" },
    { EXPECTED_CHAIN_ID: "1" },
    { REGISTRY_ADDRESS: "0x" + "0".repeat(40) },
    { REGISTRY_PUBLISHER: env.REGISTRY_ADDRESS },
    { REGISTRY_PUBLISHER: "0x" + "0".repeat(40) },
    { REGISTRY_CODE_HASH: "0x" + "1".repeat(64) },
    { REGISTRY_PUBLISHER_NAME: "" },
    { REGISTRY_CONFIRMATIONS: "1" },
    { RPC_URL: "http://example.com" },
    { RPC_URL: "https://user:pw@example.com" },
  ])
    expect(() => registryConfig({ ...env, ...changes })).toThrow(
      "Invalid registry configuration",
    );
});

it("does not fetch for disabled, invalid, absent or untrusted releases", async () => {
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  const off = createRegistryEndpoint({});
  expect(await (await off(request(), id)).json()).toEqual({ status: "disabled" });
  const run = createRegistryEndpoint({ ...env, REGISTRY_PUBLISHER_NAME: "Another" });
  for (const params of [
    "source=index&source=publisher",
    "rpc=x",
    "publisher=x",
    "version=x",
    "digest=x",
    "source=index&version=" + revision,
  ])
    expect((await run(request(params), id)).status).toBe(400);
  expect((await run(request(), "x".repeat(161))).status).toBe(400);
  expect((await run(request(), "unknown")).status).toBe(404);
  expect((await (await run(request(), id)).json()).status).toBe("untrusted_publisher");
  expect(fetcher).not.toHaveBeenCalled();
});

it("checks chain ID before reading code and never accepts caller RPC overrides", async () => {
  const fetcher = vi.fn(async (_input: unknown, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    return Response.json({ jsonrpc: "2.0", id: body.id, result: "0x1" });
  });
  vi.stubGlobal("fetch", fetcher);
  const result = await createRegistryEndpoint(env)(request(), id);
  expect(await result.json()).toMatchObject({ status: "wrong_chain" });
  expect(fetcher).toHaveBeenCalledOnce();
  expect(fetcher.mock.calls[0][0]).toBe(new URL(env.RPC_URL).href);
  expect(fetcher.mock.calls[0][1].redirect).toBe("error");
});

it("returns a safe failure on RPC loss, oversized data or abort", async () => {
  const run = createRegistryEndpoint(env);
  for (const fetcher of [
    async () => {
      throw new Error("sensitive upstream error");
    },
    async () => new Response("x".repeat(524289)),
  ]) {
    vi.stubGlobal("fetch", fetcher);
    const res = await run(request(), id);
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ status: "unavailable" });
  }
  const controller = new AbortController();
  vi.stubGlobal(
    "fetch",
    async (_url: string, opts: RequestInit) =>
      new Promise((_resolve, reject) => {
        opts.signal?.addEventListener("abort", () => reject(opts.signal?.reason), {
          once: true,
        });
        controller.abort();
      }),
  );
  const res = await run(new Request(request(), { signal: controller.signal }), id);
  expect(await res.json()).toEqual({ status: "unavailable" });
});

it("bounds reads even across distinct requested IDs", async () => {
  const run = createRegistryEndpoint({});
  for (let i = 0; i < 120; i++) expect((await run(request(), "a" + i)).status).toBe(200);
  const res = await run(request(), id);
  expect(res.status).toBe(429);
  expect(res.headers.get("retry-after")).toBe("60");
});
