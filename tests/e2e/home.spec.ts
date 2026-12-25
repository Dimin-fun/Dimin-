import { test, expect } from "./fixtures";

test("ten linked chapters and glossary labels fit at all target widths", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("main section")).toHaveCount(10);
  await expect(page.locator("h1")).toHaveText("See how AI models grow.");
  await expect(page.locator("#monitor")).toContainText("Feed disconnected");
  await expect(page.locator("#monitor dt")).toHaveCount(4);
  await expect(page.locator("#monitor dd")).toHaveText([
    "—Unavailable",
    "—Unavailable",
    "—Unavailable",
    "No sync yet",
  ]);
  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    const result = await page.evaluate(async () => {
      await document.fonts.ready;
      return [
        ...document.querySelectorAll(
          "main a,main button,main h2,main summary,main label,main textarea",
        ),
      ]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return (
            r.left < -0.5 ||
            r.right > innerWidth + 0.5 ||
            (el.closest("figcaption") && r.height > 44.5)
          );
        })
        .map((el) => el.textContent);
    });
    expect(result, String(width)).toEqual([]);
  }
  const targets = await page
    .locator("main a[href^='#']")
    .evaluateAll((links) =>
      links.every((link) => !!document.getElementById(link.getAttribute("href")!.slice(1))),
    );
  expect(targets).toBe(true);
});

test("native tree anchors synchronize the panel and respect browser history", async ({
  page,
}) => {
  await page.goto("/");
  // A stage becomes current before native smooth scrolling reaches its anchor.
  // Check the final position so history captures the intended reading position.
  async function atAnchor(selector: string) {
    await expect(page).toHaveURL("/" + selector);
    await expect
      .poll(() =>
        page.locator(selector).evaluate((el) => {
          const padding = parseFloat(
            getComputedStyle(document.documentElement).scrollPaddingTop,
          );
          const margin = parseFloat(getComputedStyle(el).scrollMarginTop);
          return Math.abs(el.getBoundingClientRect().top - padding - margin);
        }),
      )
      .toBeLessThan(1);
  }
  await page.getByRole("link", { name: "Explore the Tree" }).click();
  await atAnchor("#tree");
  const nav = page.getByRole("navigation", { name: "Growth stages" });
  await expect(nav).toBeInViewport();
  await nav.getByText("Revision").click();
  await atAnchor("#stage-2");
  await expect(nav.getByText("Revision")).toHaveAttribute("aria-current", "step");
  await expect(page.locator("#stage-2 h3")).toBeInViewport();
  await nav.getByText("Verification").click();
  await atAnchor("#stage-4");
  await expect(nav.getByText("Verification")).toHaveAttribute("aria-current", "step");
  await expect(page.locator("#stage-4 h3")).toBeInViewport();
  await page.goBack();
  await atAnchor("#stage-2");
  await expect(nav.getByText("Revision")).toHaveAttribute("aria-current", "step");
  await page.goForward();
  await atAnchor("#stage-4");
  await expect(nav.getByText("Verification")).toHaveAttribute("aria-current", "step");
  await page.getByRole("link", { name: "Back to top" }).click();
  await expect(page.locator("h1")).toBeInViewport();
});

test("mobile tree, architecture and FAQ work with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator("html")).toHaveCSS("scroll-behavior", "auto");
  await page.getByText("Scroll to explore").click();
  await expect(page.locator("#roots-heading")).toBeInViewport();
  for (const i of [0, 1, 2, 3, 4]) {
    const link = page.locator("#tree nav a").nth(i);
    await link.click();
    await expect(link).toHaveAttribute("aria-current", "step");
    const heading = await page.locator("#stage-" + i + " h3").boundingBox();
    const plate = await page.locator("#tree nav").boundingBox();
    expect(heading!.y).toBeGreaterThan(plate!.y + plate!.height);
  }
  for (let i = 0; i < 6; i++) {
    const component = page.locator("label[for='tech-" + i + "']");
    await component.click();
    await expect(page.locator("#info-" + i)).toBeVisible();
  }
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#tech-0")).toBeChecked();
  for (const summary of await page.locator("#roadmap summary").all()) {
    await summary.press("Enter");
    await expect(summary.locator("..")).toHaveAttribute("open", "");
    await summary.press("Space");
    await expect(summary.locator("..")).not.toHaveAttribute("open", "");
  }
});

test("publisher snapshots filter locally and disclose their provenance", async ({ page }) => {
  await page.goto("/");
  const search = page.getByLabel("Search releases");
  const rows = page.locator("#collection details");
  await expect(rows).toHaveCount(4);
  await search.fill("qwen2forcausallm");
  await expect(rows).toHaveCount(1);
  await rows.locator("summary").press("Enter");
  await expect(rows).toContainText("988,097,824 bytes");
  await expect(rows).toContainText("Unverified");
  await expect(rows.getByRole("link")).toHaveAttribute(
    "href",
    /^https:\/\/huggingface\.co\/Qwen\/Qwen2.5-0.5B-Instruct\/tree\/[a-f0-9]{40}$/,
  );
  await search.fill("unknown model");
  await expect(page.getByText(/No matching releases/)).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(search).toBeFocused();
  await expect(rows).toHaveCount(4);
});

test("workspace examples become private drafts that can be cleared", async ({ page }) => {
  await page.goto("/");
  const submit = page.getByRole("button", { name: "Open draft in Workspace" });
  await expect(submit).toBeDisabled();
  const input = page.getByLabel("Research question");
  await page.getByRole("button", { name: "What does a checksum prove?" }).click();
  await expect(input).toHaveValue("What does a checksum prove?");
  const question = "PrivateDraftSample";
  const leaks: string[] = [];
  page.on("request", (r) => {
    if ((r.url() + (r.postData() ?? "")).includes(question)) leaks.push(r.url());
  });
  await input.fill(question);
  await submit.click();
  await expect(page).toHaveURL("/workspace");
  await expect(page.getByLabel("Your research draft")).toHaveValue(question);
  await page.getByRole("button", { name: "Clear draft" }).click();
  await expect(page.getByLabel("Your research draft")).toHaveValue("");
  await expect(page.getByRole("button", { name: "Clear draft" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Send question" })).toBeDisabled();
  await page.goBack();
  await expect(input).toHaveValue("");
  expect(leaks).toEqual([]);
});

test.describe("static homepage", () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 320, height: 640 } });
  test("the story and publisher references remain readable without scripting", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator("main section:visible")).toHaveCount(10);
    await expect(page.locator("figure img")).toBeVisible();
    await expect(page.getByRole("searchbox")).toHaveCount(0);
    await expect(page.locator("main form")).toBeHidden();
    await page.locator("summary").first().click();
    await expect(
      page.getByRole("link", { name: "Publisher files", exact: true }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Explore the Tree" }).click();
    await expect(page.locator("#tree-heading")).toBeInViewport();
  });
});
