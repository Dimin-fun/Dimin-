import { test, expect } from "./fixtures";

test.describe("static brand reference", () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 320, height: 640 } });
  test("colours, typography and original downloads work without scripts", async ({ page }) => {
    await page.goto("/docs/brand");
    await expect(page.locator("main button:visible")).toHaveCount(0);
    await expect(page.locator("tbody tr")).toHaveCount(10);
    await expect(page.getByRole("heading", { name: "Geist Sans" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Download PNG · Square logo" })).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Download PNG · Square logo" }),
    ).toHaveAttribute("href", "/brand/square.png");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  });
});

test("the shell keeps original assets, social preview and a sticky header", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    /\/brand\/square\.png$/,
  );
  await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute(
    "content",
    /\/brand\/square\.png$/,
  );
  await expect(page.locator("body > header img,footer img")).toHaveCount(3);
  for (const el of await page.locator("body > header img,footer img").all())
    await expect(el).toHaveAttribute("src", "/brand/mark.png");
  await expect(page.locator("#links a:visible")).toHaveText([
    "Monitor",
    "Library",
    "Verify",
    "Docs",
  ]);
  await page.goto("/docs/brand");
  await expect(page.getByRole("table", { name: "DIMIN colours" })).toBeVisible();
  await page.evaluate(() => scrollTo(0, 500));
  await expect(page.locator("body > header")).toHaveAttribute("data-scrolled", "");
  expect(
    await page.locator("body > header").evaluate((el) => el.getBoundingClientRect().top),
  ).toBe(0);
  await page.goto("/workspace");
  await expect(page.locator("aside img")).toHaveAttribute("src", "/brand/mark.png");
  await page.goto("/docs");
  await expect(page.locator("main header img")).toHaveAttribute("src", "/brand/mark.png");
});

test("the requested viewports retain two hero lines, legible type and an unobstructed header", async ({
  page,
}) => {
  await page.goto("/");
  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 820 });
    await page.evaluate(() => document.fonts.ready);
    const metrics = await page.evaluate(() => {
      const hero = document.querySelector("h1")!;
      const style = getComputedStyle(hero);
      const box = (selector: string) =>
        document.querySelector(selector)!.getBoundingClientRect();
      const logo = box("body > header a");
      const action = box("body > header a[href='/workspace']");
      return {
        size: parseFloat(style.fontSize),
        lines: hero.offsetHeight / parseFloat(style.lineHeight),
        space: action.left - logo.right,
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    expect(metrics.overflow).toBe(0);
    expect(metrics.space).toBeGreaterThan(0);
    expect(metrics.lines).toBeCloseTo(2, 1);
    expect(metrics.size).toBeGreaterThanOrEqual(width >= 1024 ? 80 : 44);
    expect(metrics.size).toBeLessThanOrEqual(width >= 1024 ? 104 : 58);
  }
});

test("arrow keys cycle the mobile menu and reduced motion keeps it still", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const toggle = page.locator("button[aria-controls=links]");
  await toggle.click();
  await expect(page.locator("#links")).toHaveCSS("animation-duration", "0s");
  await page.keyboard.press("ArrowUp");
  await expect(page.locator("#links a").last()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("#links a").first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(toggle).toBeFocused();
});

test("palette filters, clipboard feedback, help and accessible contrast drawer", async ({
  page,
}) => {
  await page.goto("/docs/brand");
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (value: string) => {
          document.body.dataset.copied = value;
        },
      },
    }),
  );
  const search = page.getByRole("searchbox");
  await search.fill("leaf");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody")).toContainText("#284E2E");
  await page.getByRole("button", { name: "Copy Leaf" }).click();
  await expect(page.getByText("Copied to clipboard")).toBeVisible();
  await expect(page.locator("body")).toHaveAttribute("data-copied", "#284E2E");
  await page.getByRole("button", { name: "Dismiss" }).click();
  await page.getByRole("combobox").selectOption("Detail");
  await expect(page.getByText("No matching colours")).toBeVisible();
  await page.getByRole("button", { name: "Reset filters" }).click();
  await expect(search).toBeFocused();
  await expect(page.locator("tbody tr")).toHaveCount(10);
  const tooltip = page.getByRole("button", { name: "About contrast" });
  await tooltip.focus();
  await expect(page.getByRole("tooltip")).toBeVisible();
  await tooltip.press("Escape");
  await expect(page.getByRole("tooltip")).toBeHidden();
  const trigger = page.getByRole("button", { name: "Check contrast" });
  await trigger.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("status")).toContainText("8.72");
  const field = dialog.getByLabel("Text colour");
  await field.fill("bad");
  await expect(dialog.getByRole("alert")).toBeVisible();
  await expect(dialog.getByText("Swap colours")).toBeDisabled();
  await field.fill("#284E2E");
  await dialog.getByText("Swap colours").click();
  await expect(field).toHaveValue("#F9F6E6");
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
});

test("filters survive tab changes without loading the original square early", async ({
  page,
}) => {
  const square: string[] = [];
  page.on("request", (req) => {
    if (req.url().endsWith("/brand/square.png")) square.push(req.url());
  });
  await page.goto("/docs/brand");
  const search = page.getByRole("searchbox");
  await search.fill(" LEAF ");
  await page.getByRole("combobox").selectOption("Ink");
  await page.getByRole("tab", { name: "Typography" }).click();
  await page.getByRole("tab", { name: "Colours" }).click();
  await expect(search).toHaveValue(" LEAF ");
  await expect(page.getByRole("combobox")).toHaveValue("Ink");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  expect(square).toHaveLength(0);
});

test("hover help avoids the header and accepts Escape without focus", async ({ page }) => {
  await page.goto("/docs/brand");
  const help = page.getByRole("button", { name: "About contrast" });
  const tip = page.getByRole("tooltip");
  await help.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 85));
  await help.hover();
  await expect(tip).toBeInViewport({ ratio: 1 });
  const header = await page.locator("body > header").boundingBox();
  expect((await tip.boundingBox())!.y).toBeGreaterThanOrEqual(header!.height);
  await page.keyboard.press("Escape");
  await expect(tip).toBeHidden();
  await help.focus();
  await page.mouse.move(0, 0);
  await expect(tip).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(tip).toBeHidden();
});

test("a delayed clipboard result cannot replace newer feedback or drop focus", async ({
  page,
}) => {
  await page.goto("/docs/brand");
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: (text: string) =>
          text === "#F9F6E6"
            ? new Promise<void>((_, reject) =>
                window.addEventListener("release-copy", () => reject(new Error("denied")), {
                  once: true,
                }),
              )
            : Promise.resolve(),
      },
    }),
  );
  const paper = page.getByRole("button", { name: "Copy Paper" });
  const leaf = page.getByRole("button", { name: "Copy Leaf" });
  await paper.press("Enter");
  await expect(paper).toHaveAttribute("aria-busy", "true");
  await expect(paper).toBeFocused();
  await leaf.press("Enter");
  await expect(page.getByText("Copied to clipboard")).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("release-copy")));
  await expect(paper).toHaveAttribute("aria-busy", "false");
  const dismiss = page.getByRole("button", { name: "Dismiss" });
  await expect(dismiss).toHaveCount(1);
  await dismiss.press("Escape");
  await expect(leaf).toBeFocused();
  await expect(dismiss).toHaveCount(0);
  await expect(page.locator("main [role=alert]")).toHaveCount(0);
});

test("tabs, source downloads and modal work at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/docs/brand");
  const tab = page.getByRole("tab", { name: "Colours" });
  await tab.press("ArrowRight");
  await expect(page.getByRole("heading", { name: "Geist Mono" })).toBeVisible();
  await page.keyboard.press("End");
  await page.getByText("Transparent mark").click();
  await expect(
    page.getByRole("link", { name: "Download PNG · Transparent mark" }),
  ).toHaveAttribute("href", "/brand/mark.png");
  const button = page.getByRole("button", { name: "Preview square logo" });
  await button.click();
  await expect(page.locator("dialog[open] img")).toHaveAttribute("src", "/brand/square.png");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(button).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test("a clipboard denial leaves the palette readable and shows recovery text", async ({
  page,
}) => {
  await page.goto("/docs/brand");
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async () => {
          throw new Error("Not allowed");
        },
      },
    }),
  );
  await page.getByRole("button", { name: "Copy Paper" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Clipboard unavailable",
  );
  await expect(page.getByText("#F9F6E6", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Dismiss" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
});
