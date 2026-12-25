import { describe, it, expect, vi, afterEach } from "vitest";
import { catalogResponse } from "../../src/server/catalog/api";
import { coverage, freshness } from "../../src/shared/explorer";
import { listParams } from "../../src/server/catalog/params";

const get = (query: string, headers?: HeadersInit) =>
  catalogResponse(
    new Request("https://example.org/api/models?" + query, { headers }),
    "models",
  );
afterEach(() => vi.unstubAllEnvs());
describe("public catalog", () => {
  it("rejects unknown and repeated filters, invalid ranges, cursors and unbounded pages", async () => {
    for (const query of [
      "sort=raw",
      "limit=51",
      "limit=0",
      "q=a&q=b",
      "status=okay",
      "cursor=-1",
      "minBytes=4&maxBytes=2",
      "unexpected=1",
      "cursor=1e6",
      "minBytes=9223372036854775808",
    ]) {
      const result = await get(query);
      expect(result.status).toBe(400);
      expect((await result.json()).error).toEqual({
        code: "INVALID_REQUEST",
        retryable: false,
      });
    }
    expect(listParams.parse({ limit: "50" }).limit).toBe(50);
  });
  it("keeps private searches uncached and public results revalidatable", async () => {
    const url = "source=publisher&limit=1";
    const r = await get(url);
    expect(r.status).toBe(200);
    const first = await r.json();
    expect(first.data.total).toBe(4);
    expect(first.data.items).toHaveLength(1);
    expect(first.data.stats).toBeNull();
    expect(first.asOf).toBeTruthy();
    expect((await get(url, { "If-None-Match": r.headers.get("etag")! })).status).toBe(304);
    expect((await (await get(url + "&cursor=1")).json()).data.items[0].id).not.toBe(
      first.data.items[0].id,
    );
    expect((await get(url + "&q=test")).headers.get("cache-control")).toContain("no-store");
  });
  it("does not infer a successful match from a missing denominator or round partial coverage to 100%", () => {
    expect(coverage(0, 0)).toBe("Unknown");
    expect(coverage(0, 3)).toBe("0%");
    expect(coverage(9999, 10000)).toBe(">99.9%");
    expect(freshness(null)).toBe("unknown");
    expect(freshness("2000-01-01")).toBe("stale");
  });
  it("returns a safe service error and honors cancellation", async () => {
    vi.stubEnv("DATABASE_URL", "not-a-url-secret");
    const response = await get("");
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("secret");
    const stopped = await catalogResponse(
      new Request("https://example.org", { signal: AbortSignal.abort() }),
      "monitor",
    );
    expect(stopped.status).toBe(504);
  });
});
