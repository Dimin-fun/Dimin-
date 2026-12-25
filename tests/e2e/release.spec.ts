import { test, expect } from "./fixtures";
import { readFileSync } from "node:fs";
test("local production build keeps canonical links clean and search engines out", async ({
  page,
  request,
  baseURL,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const path of [
    "/",
    "/docs",
    "/workspace",
    "/library",
    "/library/qwen-qwen2-5-0-5b-instruct",
  ]) {
    await page.goto(path + (path.startsWith("/library") ? "?source=publisher" : ""));
    const canonical = new URL(
      path + (path.startsWith("/library/") ? "?source=publisher" : ""),
      baseURL,
    ).href;
    await expect(page.locator('link[rel="canonical"]')).toHaveJSProperty("href", canonical);
    const og = await page.locator('meta[property="og:url"]').getAttribute("content");
    expect(new URL(og ?? "").href).toBe(canonical);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  }
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /");
  const map = await request.get("/sitemap.xml");
  expect(map.ok()).toBe(true);
  expect(await map.text()).not.toContain("<loc>");
});
test("publisher share links reopen the pinned revision without private UI state", async ({
  page,
  baseURL,
}) => {
  const path = "/library/qwen-qwen2-5-0-5b-instruct";
  const query = "?source=publisher&version=7ae557604adf67be50417f59c2c2f167def9a775";
  await page.goto(path + query + "&cursor=0&draft=private-test&compare=invalid");
  const shared = await page.locator('meta[property="og:url"]').getAttribute("content");
  expect(shared).toBe(new URL(path + query, baseURL).href);
  await expect(page.locator('link[rel="canonical"]')).toHaveJSProperty("href", shared);
  await page.goto(shared!);
  await expect(
    page.getByRole("heading", { name: "Qwen2.5-0.5B-Instruct", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Publisher snapshot", { exact: true })).toBeVisible();
});
test("release serves original icon, sharing assets, disabled services and branded errors", async ({
  request,
}) => {
  for (const asset of [
    "brand/favicon.png",
    "brand/mark.png",
    "brand/square.png",
    "images/tree-study.svg",
    "favicon.ico",
  ]) {
    const response = await request.get("/" + asset);
    expect(response.ok()).toBe(true);
    expect(
      (await response.body()).equals(
        readFileSync("public/" + (asset === "favicon.ico" ? "brand/favicon.png" : asset)),
      ),
    ).toBe(true);
  }
  expect(await (await request.get("/api/status/database")).json()).toEqual({
    available: false,
  });
  expect(await (await request.get("/api/chat")).json()).toMatchObject({
    catalog: true,
    ollama: false,
    claude: false,
  });
  expect(await (await request.get("/api/registry/release")).json()).toEqual({
    status: "disabled",
  });
  const missing = await request.get("/missing-release");
  expect(missing.status()).toBe(404);
  expect(await missing.text()).toContain("Page not found");
});
