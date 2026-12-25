import { test, expect } from "./fixtures";
import type { Page } from "@playwright/test";

const hero = '[data-view="hero"]',
  growth = '[data-view="growth"]';
async function jump(page: Page, index: number) {
  await page
    .locator(index < 0 ? "#tree" : "#stage-" + index)
    .evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
}
async function webgl(page: Page, view: string) {
  await expect(page.locator(view)).toHaveAttribute("data-renderer", "webgl", {
    timeout: 15000,
  });
}
async function watchDraws(page: Page) {
  await page.addInitScript(() => {
    const proto = WebGL2RenderingContext.prototype;
    const draw = proto.drawElementsInstanced;
    proto.drawElementsInstanced = function (...args) {
      if (this.canvas instanceof HTMLCanvasElement) {
        const canvas = this.canvas;
        canvas.dataset.frames = String(Number(canvas.dataset.frames ?? 0) + 1);
        canvas.dataset.instances = String(args[4]);
      }
      draw.apply(this, args);
    };
  });
}
test("scrolling is reversible and paused or offscreen trees stop drawing", async ({ page }) => {
  await watchDraws(page);
  await page.goto("/");
  await webgl(page, hero);
  const canvas = page.locator(hero + " canvas");
  await expect
    .poll(async () => Number(await canvas.getAttribute("data-instances")))
    .toBeGreaterThan(90);
  await page.locator("figure").getByText("Pause motion").click();
  await expect(page.locator(hero)).toHaveAttribute("data-running", "false");
  async function stopped() {
    const frames = () => canvas.getAttribute("data-frames");
    await page.waitForTimeout(160);
    const before = await frames();
    await page.waitForTimeout(250);
    expect(await frames()).toBe(before);
  }
  await stopped();
  await page.locator("figure").getByText("Resume motion").click();
  await jump(page, -1);
  await webgl(page, growth);
  await stopped();
  const dots = page.locator(growth + " [data-node]:visible");
  await expect(dots).toHaveCount(0);
  for (const i of [0, 1, 2, 3, 4, 3, 2, 1, 0]) {
    await jump(page, i);
    await expect(page.locator("#stage-" + i)).toHaveAttribute("data-current", "true");
    await expect(dots).toHaveCount(i === 4 ? 4 : 0);
  }
  await jump(page, 4);
  const first = page.locator(growth + " [data-node]").first();
  await expect(first).toBeVisible();
  await page.mouse.move(0, 0);
  const before = await first.getAttribute("style");
  await page.locator(growth).hover({ position: { x: 8, y: 18 } });
  await expect.poll(() => first.getAttribute("style")).not.toBe(before);
  await page.locator("#tree").getByText("Pause motion").click();
  await expect(dots).toHaveCount(4);
  await first.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Qwen2.5-0.5B-Instruct");
  await dialog.getByRole("button", { name: /Qwen/ }).press("ArrowRight");
  await expect(dialog).toContainText("SmolLM2-360M-Instruct");
  await expect(dialog.getByRole("link")).toHaveAttribute("href", /HuggingFaceTB/);
  await page.keyboard.press("Escape");
  await expect(first).toBeFocused();
  await first.press("Enter");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await page.locator("#tree").getByText("Resume motion").click();
  await page.locator("header a[href='/docs']").first().click();
  await expect(page.locator("canvas")).toHaveCount(0);
  await page.goBack();
  await expect(page.locator("#tree")).toBeVisible();
});
test("context loss switches to the illustrated reference and keeps inspection available", async ({
  page,
}) => {
  await page.goto("/");
  await webgl(page, hero);
  await jump(page, 4);
  await expect(page.locator(growth)).toBeInViewport();
  await webgl(page, growth);
  await page.locator(growth + " canvas").evaluate((el) => {
    const gl = (el as HTMLCanvasElement).getContext("webgl2")!;
    gl.getExtension("WEBGL_lose_context")!.loseContext();
  });
  await expect(page.locator(growth)).toHaveAttribute("data-renderer", "svg");
  await expect(page.locator(growth + " img")).toHaveCSS("opacity", "1");
  await page.getByRole("button", { name: "Inspect MiniLM" }).click();
  await expect(page.getByRole("dialog")).toContainText("all-MiniLM-L6-v2");
});
for (const mode of ["reduced", "unavailable"]) {
  test("static tree and keyboard inspection with WebGL " + mode, async ({ page }) => {
    if (mode === "reduced") await page.emulateMedia({ reducedMotion: "reduce" });
    else
      await page.addInitScript(() => {
        const getContext = HTMLCanvasElement.prototype.getContext;
        Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
          value: function (this: HTMLCanvasElement, kind: string, ...args: unknown[]) {
            return kind.startsWith("webgl")
              ? null
              : Reflect.apply(getContext, this, [kind, ...args]);
          },
        });
      });
    await page.goto("/");
    await jump(page, 4);
    await page.getByRole("button", { name: "Inspect models" }).press("Enter");
    await expect(page.getByRole("dialog")).toContainText("Unverified");
    await page.keyboard.press("Escape");
    await expect(page.locator("canvas")).toHaveCount(0);
    await expect(page.locator(growth + " img")).toBeVisible();
  });
}
test("sustained slow frames step down quality before switching to SVG", async ({ page }) => {
  // Simulate a slow compositor without changing WebGL, the app clock or its thresholds.
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (callback) =>
      raf((time) => {
        window.setTimeout(() => callback(time), 84);
      });
  });
  await page.goto("/");
  await webgl(page, hero);
  await expect(page.locator(hero)).toHaveAttribute("data-quality", "economy", {
    timeout: 12000,
  });
  await expect(page.locator(hero)).toHaveAttribute("data-renderer", "svg", { timeout: 12000 });
  await expect(page.locator(hero + " canvas")).toHaveCount(0);
});
test.describe("touch tree", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 3 });
  test("touch inspection works after a resize with capped resolution", async ({ page }) => {
    await page.goto("/");
    await webgl(page, hero);
    await jump(page, 4);
    await expect(page.locator(growth)).toBeInViewport();
    await webgl(page, growth);
    for (const width of [390, 320, 768, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await jump(page, 4);
      await expect(page.getByRole("button", { name: "Inspect FLAN-T5" })).toBeVisible();
      await expect
        .poll(() =>
          page
            .locator(growth + " canvas")
            .evaluate((el) => (el as HTMLCanvasElement).width / el.clientWidth),
        )
        .toBeLessThanOrEqual(width <= 760 ? 1.25 : 1.51);
    }
    for (const [width, height] of [
      [568, 320],
      [844, 390],
      [390, 844],
    ]) {
      await page.setViewportSize({ width, height });
      await jump(page, 4);
      await expect(page.getByRole("button", { name: "Inspect FLAN-T5" })).toBeInViewport({
        ratio: 1,
      });
      await expect(page.locator("#tree").getByText("Inspect models")).toBeInViewport({
        ratio: 1,
      });
    }
    await page.getByRole("button", { name: "Inspect FLAN-T5" }).tap();
    await expect(page.getByRole("dialog")).toContainText("flan-t5-small");
    await page.getByRole("button", { name: "Close", exact: true }).tap();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
});
