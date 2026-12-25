import { test, expect } from "./fixtures";

test("the home page and web health remain available without a database", async ({
  page,
  request,
}) => {
  const response = await request.get("/api/status/database");
  expect(response.ok()).toBe(true);
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect(await response.json()).toEqual({ available: false });
  let count = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/api/status/database")) count++;
  });
  await page.goto("/");
  await expect(page.locator("h1")).toHaveText("See how AI models grow.");
  const monitor = page.locator("#monitor");
  await monitor.scrollIntoViewIfNeeded();
  await expect(monitor.getByText("Database unavailable")).toBeVisible();
  const prior = count;
  await monitor.getByRole("button", { name: "Retry" }).click();
  await expect.poll(() => count).toBeGreaterThan(prior);
  await expect(monitor.getByText("Database unavailable")).toBeVisible();
  await page.goto("/status");
  await expect(page.getByText("Database unavailable")).toBeVisible();
  expect((await request.get("/api/health")).ok()).toBe(true);
});
test("retry updates the database signal independently of the catalog feed", async ({
  page,
}) => {
  let active = false;
  await page.route("**/api/status/database", (route) =>
    route.fulfill({ json: { available: active } }),
  );
  await page.goto("/#monitor");
  const section = page.locator("#monitor");
  await expect(section.getByText("Database unavailable")).toBeVisible();
  active = true;
  await section.getByRole("button", { name: "Retry" }).click();
  await expect(section.getByText("Database available")).toBeVisible();
  await expect(section.getByText("Feed disconnected")).toBeVisible();
});
