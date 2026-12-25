import { test, expect } from "./fixtures";
test("registry disabled keeps the public release and local verifier available", async ({
  page,
  request,
}) => {
  const id = "qwen-qwen2-5-0-5b-instruct";
  const path = "/api/registry/" + id;
  expect((await request.post(path)).status()).toBe(405);
  expect((await request.get(path + "?digest=forbidden")).status()).toBe(400);
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/library/" + id + "?source=publisher");
  const lookup = page.waitForRequest((r) => r.url().includes(path));
  await page.getByRole("button", { name: "Check registry" }).press("Enter");
  const req = await lookup;
  expect(req.method()).toBe("GET");
  expect([...new URL(req.url()).searchParams.keys()]).toEqual(["source", "version"]);
  await expect(page.getByText("Registry disabled", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Check again" })).toBeEnabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
    true,
  );
  await page.goto("/verify");
  await expect(page.getByRole("heading", { name: "File verification" })).toBeVisible();
});
