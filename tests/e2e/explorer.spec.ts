import { test, expect } from "./fixtures";
import { createHash } from "node:crypto";

test("catalog endpoints enforce limits, empty availability and explicit snapshot provenance", async ({
  request,
}) => {
  expect((await request.get("/api/models?limit=51")).status()).toBe(400);
  expect((await request.get("/api/monitor?cursor=-1")).status()).toBe(400);
  expect((await request.get("/api/models")).status()).toBe(503);
  expect((await (await request.get("/api/status")).json()).data.available).toBe(false);
  expect((await request.get("/api/models/missing?source=publisher")).status()).toBe(404);
  const page = await (
    await request.get("/api/monitor?source=publisher&limit=1&family=qwen")
  ).json();
  expect(page.source).toBe("publisher");
  const item = page.data.items[0];
  const detail = await (
    await request.get("/api/models/" + item.id + "?source=publisher&version=" + item.version)
  ).json();
  expect(detail.data.artifacts[0].bytes).toBe("988097824");
  expect(detail.data.manifest).toBe(
    "ae6c3a782d319270a7b36bef5be9fa9de91a3cdb9a3e5a6bb8bb65ea924c625a",
  );
});
test("keyboard selection follows the release between branches, timeline, table and reload", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/monitor");
  await page.getByRole("button", { name: /Inspect Qwen/ }).press("Enter");
  await expect(page.locator("main aside")).toContainText("Qwen/Qwen2.5");
  await page.getByRole("button", { name: "timeline" }).press("Space");
  await expect(page.locator("main aside")).toContainText("Qwen/Qwen2.5");
  await page.getByRole("button", { name: "table", exact: true }).press("Enter");
  await page.reload();
  await expect(page.getByRole("row").filter({ hasText: "Qwen" })).toContainText("Selected");
  await page.getByRole("button", { name: "Filters" }).press("Enter");
  await page.getByLabel("Publisher", { exact: true }).fill("google");
  await page.getByLabel("Max file bytes").fill("400000000");
  await page.getByRole("button", { name: "Apply filters" }).press("Enter");
  await page.waitForURL(/publisher=google/);
  await page.reload();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("main aside")).toContainText("flan-t5-small");
  await page.getByRole("button", { name: "Clear filters" }).press("Enter");
  await expect(page.locator("tbody tr")).toHaveCount(4);
});
test("library sorts, searches, compares two revisions and hands the selection to a draft", async ({
  page,
}) => {
  await page.goto("/library");
  const search = page.getByRole("searchbox");
  await search.fill("nothing-in-this-collection");
  await search.press("Enter");
  await expect(page.getByText("No matching releases")).toBeVisible();
  await page.getByRole("button", { name: "Reset search" }).click();
  await page.getByLabel("Sort models").selectOption("largest");
  await expect(page.locator("article h2").first()).toContainText("Qwen");
  await page.getByLabel("Models per page").selectOption("2");
  await expect(page.locator("article")).toHaveCount(2);
  await page.getByRole("button", { name: "Next", exact: true }).press("Enter");
  await expect(page.locator("article h2").first()).toContainText("flan");
  await page.getByRole("button", { name: "Previous", exact: true }).press("Enter");
  await page.getByLabel("Models per page").selectOption("8");
  await expect(page.locator("article")).toHaveCount(4);
  const picks = page.getByRole("checkbox");
  await picks.first().press("Space");
  await expect(picks.first()).toBeChecked();
  await picks.nth(1).press("Space");
  await expect(picks.nth(2)).toBeDisabled();
  await page.reload();
  const compare = page.getByRole("region", { name: "Comparison" });
  await expect(compare.getByText("Publisher source")).toHaveCount(2);
  await compare.getByText("Ask Dimin").press("Enter");
  await expect(page.getByLabel("Your research draft")).toHaveValue(
    /Compare Qwen.*and HuggingFaceTB/,
  );
});
test("release reference is bound to public identifiers and available on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/library?q=Qwen");
  await page.locator("article h2 a").press("Enter");
  await expect(page.locator("main")).toContainText("fdf756fa7fcbe740");
  await page.getByText("Verify file", { exact: true }).press("Enter");
  await expect(page.getByLabel(/Expected SHA-256/)).toHaveValue(/^fdf756/);
  await page.getByRole("button", { name: "Check registry" }).press("Enter");
  await expect(page.getByText("Registry disabled", { exact: true })).toBeVisible();
  await expect(page.getByLabel(/Expected SHA-256/)).toHaveValue(/^fdf756/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});
test("hashing, manifest inspection, mismatch and retry never transmit local data", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/verify");
  await page.waitForLoadState("networkidle");
  const sent: string[] = [];
  page.on("request", (r) => {
    if (
      r.method() !== "GET" ||
      r.postDataBuffer() ||
      /private-blob|local-secret|private-manifest/.test(r.url())
    )
      sent.push(r.resourceType());
  });
  const data = Buffer.from("local-secret");
  const digest = createHash("sha256").update(data).digest("hex");
  const file = page.getByLabel("Choose local file");
  await file.setInputFiles({
    name: "private-blob.bin",
    mimeType: "application/octet-stream",
    buffer: data,
  });
  await expect(page.getByText("Computed only", { exact: true })).toBeVisible();
  await page.getByLabel("Copy computed digest").press("Enter");
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(digest);
  await page.getByLabel(/Expected SHA-256/).fill("0".repeat(64));
  await expect(page.getByText("Mismatch", { exact: true })).toBeVisible();
  const upload = page.getByLabel("Choose manifest");
  const json = { name: "private-manifest.json", mimeType: "application/json" };
  await upload.setInputFiles({ ...json, buffer: Buffer.from("{") });
  await expect(page.getByText(/Invalid manifest/)).toBeVisible();
  await upload.setInputFiles({
    ...json,
    buffer: Buffer.from(
      JSON.stringify({
        format: "dimin.manifest.v1",
        model: "test/model",
        revision: "a".repeat(40),
        files: [{ path: "a.bin", bytes: String(data.length), sha256: digest }],
      }),
    ),
  });
  await page.getByText("Use file digest").press("Enter");
  await expect(page.getByText("Match", { exact: true })).toBeVisible();
  await file.setInputFiles({ ...json, name: "empty", buffer: Buffer.alloc(0) });
  await expect(page.getByText(createHash("sha256").digest("hex"))).toBeVisible();
  await file.evaluate((el) => {
    const input = el as HTMLInputElement,
      dt = new DataTransfer();
    const part = new Uint8Array(1024 * 1024);
    dt.items.add(new File(Array(64).fill(part), "private-blob-large"));
    input.files = dt.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await page.getByRole("button", { name: "Cancel" }).press("Enter");
  await expect(page.getByText("Cancelled", { exact: true })).toBeVisible();
  await page.getByText("Retry", { exact: true }).press("Enter");
  await expect(
    page.getByText(
      createHash("sha256")
        .update(Buffer.alloc(64 * 1024 * 1024))
        .digest("hex"),
    ),
  ).toBeVisible({ timeout: 15000 });
  expect(sent).toEqual([]);
});
