import { AxeBuilder } from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

async function checkAccessibility(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
    .analyze();
  expect(
    violations.map(({ id, nodes }) => ({
      id,
      targets: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
    })),
  ).toEqual([]);
}

for (const path of [
  "/",
  "/monitor",
  "/library",
  "/library/qwen-qwen2-5-0-5b-instruct?source=publisher",
  "/verify",
  "/workspace",
  "/docs",
  "/docs/brand",
  "/privacy",
  "/status",
]) {
  test("responsive layout and accessibility for " + path, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    for (const width of [1440, 1920, 1280, 1024, 768, 844, 430, 390, 375, 320]) {
      await page.setViewportSize({
        width,
        height: width === 844 ? 390 : width >= 768 ? 960 : 820,
      });
      await page.evaluate(
        () =>
          new Promise<void>((done) =>
            requestAnimationFrame(() => requestAnimationFrame(() => done())),
          ),
      );
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        path + " at " + width,
      ).toBeLessThanOrEqual(width);
      if (width === 1440 || width === 320) await checkAccessibility(page);
    }
  });
}

test("offline library reconnects without losing a deep link", async ({ page, context }) => {
  await page.goto("/library?source=publisher&publisher=google");
  const title = page.getByText(/flan-t5-small/i).first();
  await expect(title).toBeVisible();
  await page.waitForLoadState("networkidle");
  try {
    await context.setOffline(true);
    await expect(page.getByText("Offline. Reconnect to refresh the catalog.")).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
  await expect(title).toBeVisible();
  await expect(page).toHaveURL(/publisher=google/);
});

test("mobile command palette exposes accessible controls and restores focus", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 730 });
  await page.goto("/workspace");
  const draft = page.getByLabel("Your research draft");
  await draft.focus();
  await page.keyboard.press("Control+k");
  await expect(page.getByLabel("Find a command")).toBeFocused();
  await checkAccessibility(page);
  await page.keyboard.press("Escape");
  await expect(draft).toBeFocused();
});

test("combined catalog filters survive refresh and copy the selected identifier", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/library?source=publisher");
  await expect(page.locator("article")).toHaveCount(4);
  await page.getByRole("button", { name: "Filters" }).click();
  for (const [label, value] of Object.entries({
    Publisher: "Qwen",
    "Model family": "Qwen",
    License: "apache",
    Revision: "7ae55760",
    "Min file bytes": "988097824",
    "Max file bytes": "988097824",
  }))
    await page.getByLabel(label, { exact: true }).fill(value);
  await page.getByLabel("Verification status").selectOption("Unknown");
  await checkAccessibility(page);
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.locator("article")).toHaveCount(1);
  const response = page.waitForResponse((r) => r.url().includes("/api/models?") && r.ok());
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await response;
  await page.reload();
  await expect(page.locator("article")).toHaveCount(1);
  await page.getByRole("button", { name: /Copy model identifier for Qwen/ }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("Qwen/Qwen2.5-0.5B-Instruct");
  await page.getByRole("button", { name: "table", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.goBack();
  await expect(page.locator("article")).toHaveCount(1);
  await page.getByRole("button", { name: /Filters/ }).click();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.locator("article")).toHaveCount(4);
});
