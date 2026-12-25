import { test, expect } from "./fixtures";

test("all shell destinations respond and expose the expected page", async ({
  page,
  request,
}) => {
  await page.goto("/");
  const icon = page.locator('link[rel="icon"][href="/brand/favicon.png"]');
  await expect(icon).toHaveCount(1);
  const favicon = await request.get("/brand/favicon.png");
  expect(favicon.headers()["content-type"]).toContain("image/png");
  for (const path of [
    "monitor",
    "library",
    "verify",
    "docs",
    "workspace",
    "privacy",
    "status",
  ]) {
    await page.locator("header, footer").locator(`a[href="/${path}"]`).first().click();
    await expect(page).toHaveURL("/" + path);
    await expect(page.locator("h1")).toBeVisible();
    if (!["privacy", "status"].includes(path))
      await expect(page.locator('header a[aria-current="page"]')).toHaveAttribute(
        "href",
        "/" + path,
      );
  }
  await page.getByRole("link", { name: "DIMIN home" }).click();
  await expect(page).toHaveURL("/");
  for (const term of ["file", "version", "source"]) {
    await page.locator(`figure a[href="/docs#${term}"]`).click();
    await expect(page.locator("#" + term)).toBeInViewport();
    await page.goBack();
  }
  await expect(page).toHaveURL("/");
});
test("header and footer expose the DIMIN profiles on X and GitHub on mobile and desktop", async ({
  page,
}) => {
  await page.goto("/");
  const profiles = [
    ["DIMIN on X (opens in a new tab)", "https://x.com/Dimin_fun"],
    ["DIMIN on GitHub (opens in a new tab)", "https://github.com/Dimin-fun/Dimin-"],
  ];
  for (const width of [320, 390, 921, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    for (const [area, [name, href]] of ["header", "footer"].flatMap((area) =>
      profiles.map((profile) => [area, profile] as const),
    )) {
      const profile = page.locator("body > " + area).getByRole("link", { name });
      await expect(profile).toHaveAttribute("href", href);
      await expect(profile).toHaveAttribute("target", "_blank");
      await expect(profile).toHaveAttribute("rel", "noopener noreferrer");
      await expect(profile.locator("svg")).toBeVisible();
      await profile.focus();
      await expect(profile).toBeFocused();
      await profile.click({ trial: true });
    }
  }
});
test("health is scoped to the server", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.ok()).toBe(true);
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect(await response.json()).toEqual({ service: "dimin", scope: "web", ok: true });
  expect((await request.get("/missing")).status()).toBe(404);
});
test("mobile navigation returns focus on Escape and supports keyboard links", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByText("Skip to content")).toBeFocused();
  const toggle = page.getByRole("button", { name: "Open navigation" });
  await toggle.click();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Overview", exact: true })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(toggle).toBeFocused();
  await toggle.press("Enter");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/monitor");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
});
test("the diagram and shell fit small and large screens", async ({ page }) => {
  await page.goto("/");
  for (const width of [320, 390, 540, 760, 761, 768, 920, 921, 1024, 1170, 1171, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    await page.locator("figure img").evaluate((image) => (image as HTMLImageElement).decode());
    await expect(page.locator("figure img")).toHaveJSProperty("complete", true);
    expect(
      await page
        .locator("figure img")
        .evaluate((image) => (image as HTMLImageElement).naturalWidth),
    ).toBeGreaterThan(0);
  }
});

test("the status action makes exactly one document request", async ({ page, request }) => {
  const requests: string[] = [];
  page.on("request", (r) => {
    if (new URL(r.url()).pathname === "/api/health") requests.push(r.resourceType());
  });
  await page.goto("/status");
  await page.getByRole("link", { name: "Check server response" }).click();
  await expect(page).toHaveURL("/api/health");
  await expect(page.locator("body")).toContainText('"service":"dimin"');
  expect(requests).toEqual(["document"]);
  const fallback = await request.get("/favicon.ico");
  expect(fallback.status()).toBe(200);
  expect(fallback.headers()["content-type"]).toContain("image/png");
  expect(
    (await fallback.body()).equals(await (await request.get("/brand/favicon.png")).body()),
  ).toBe(true);
});

test("the disclosure fits a short window and closes on outside clicks and resize", async ({
  page,
}) => {
  await page.setViewportSize({ width: 740, height: 280 });
  await page.goto("/");
  const toggle = page.locator('button[aria-controls="links"]');
  const list = page.locator("#links");
  await toggle.click();
  await expect(list).toBeVisible();
  expect(await list.evaluate((el) => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(
    280,
  );
  await list.getByRole("link", { name: "Docs" }).click();
  await expect(page).toHaveURL("/docs");
  await page.setViewportSize({ width: 390, height: 800 });
  await toggle.click();
  await page.mouse.click(30, 550);
  await expect(list).toBeHidden();
  await toggle.click();
  await list.getByRole("link", { name: "Docs" }).click();
  await expect(toggle).toBeFocused();
  await toggle.click();
  await list.getByRole("link", { name: "Verify" }).focus();
  await page.setViewportSize({ width: 1024, height: 800 });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(list).toBeHidden();
});

test("the phone fallback is a compact scalable image with no raster download", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  const images: string[] = [];
  page.on("request", (req) => {
    if (req.resourceType() === "image") images.push(req.url());
  });
  await page.goto("/");
  const image = page.locator("figure img");
  const src = await image.evaluate(async (el) => {
    const img = el as HTMLImageElement;
    await img.decode();
    return new URL(img.currentSrc).pathname;
  });
  expect(src).toBe("/images/tree-study.svg");
  const file = await request.get(src);
  expect(file.headers()["content-type"]).toContain("image/svg+xml");
  expect((await file.body()).length).toBeLessThan(8192);
  expect(images.some((path) => /model-tree\.png|specimen\.png/.test(path))).toBe(false);
});

test("each overview destination and its guide link work on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  const destinations = [
    ["main a[href='/library']", "library", "source"],
    ["main a[href='/monitor']", "monitor", "version"],
    ["main a[href='/verify']", "verify", "file"],
    ["header a[href='/workspace']", "workspace", "source"],
  ];
  for (const [selector, route, term] of destinations) {
    await page.goto("/");
    await page.locator(selector).last().click();
    await expect(page).toHaveURL("/" + route);
    await expect(page.locator("main h1")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );
    await page.locator("main a.action").click();
    await expect(page).toHaveURL("/docs#" + term);
    await expect(page.locator("#" + term)).toBeInViewport();
  }
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 320, height: 700 } });
  test("mobile navigation and content remain usable", async ({ page }) => {
    await page.goto("/docs");
    await expect(page.locator("header button")).toBeHidden();
    await page.locator('header a[href="/monitor"]').click();
    await expect(page).toHaveURL("/monitor");
    await expect(page.locator("main h1")).toBeVisible();
    await page.locator("main a.action").click();
    await expect(page).toHaveURL("/docs#version");
  });
});
