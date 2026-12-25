import { test, expect } from "./fixtures";
test("no-key chat API validates input and falls back explicitly", async ({ request }) => {
  const status = await (await request.get("/api/chat")).json();
  expect(status.catalog).toBe(true);
  expect(status.ollama).toBe(false);
  const headers = { Origin: "http://127.0.0.1:3101" };
  const bad = await request.post("/api/chat", {
    headers,
    data: { question: "hi", html: "ignored?" },
  });
  expect(bad.status()).toBe(400);
  const res = await request.post("/api/chat", {
    headers,
    data: { question: "Search Qwen", engine: "claude", localOnly: true, allowClaude: true },
  });
  expect(res.headers()["cache-control"]).toContain("no-store");
  const answer = await res.json();
  expect(answer.engine).toBe("catalog");
  expect(answer.fallback).toContain("Local only");
  expect(answer.sources).toHaveLength(1);
  expect(JSON.stringify(status)).not.toContain("API_KEY");
});
test("sending and retrying hi both return a catalog greeting", async ({ page }) => {
  await page.goto("/workspace");
  const log = page.getByRole("log");
  await page.getByLabel("Your research draft").fill("hi");
  for (const name of ["Send question", "Retry"]) {
    const response = page.waitForResponse(
      (r) => r.url().endsWith("/api/chat") && r.request().method() === "POST",
    );
    await page.getByRole("button", { name, exact: true }).click();
    const result = await response;
    expect(result.status()).toBe(200);
    expect(await result.json()).toMatchObject({
      engine: "catalog",
      answer: expect.stringContaining("Hi!"),
    });
    await expect(log).toContainText("Hi! I can help you find models");
    await expect(log.getByRole("button", { name: "Copy answer" })).toHaveCount(1);
  }
});
test("a local model can answer a catalog question on explicit request", async ({ page }) => {
  const sent: Array<{
    question: string;
    engine: string;
    localOnly: boolean;
    allowClaude: boolean;
  }> = [];
  await page.route("**/api/chat", async (route) => {
    if (route.request().method() === "GET")
      return route.fulfill({
        json: {
          catalog: true,
          ollama: true,
          claude: false,
          limits: { catalog: 1000, ollama: 100, claude: 0 },
        },
      });
    const body = route.request().postDataJSON();
    sent.push(body);
    if (body.engine === "catalog") return route.continue();
    await route.fulfill({
      json: {
        engine: "ollama",
        provider: "Ollama",
        answer: "Local test answer",
        sources: [],
        sourceIds: [],
        at: "2026-01-01T00:00:00Z",
      },
    });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/workspace");
  await page.getByLabel("Your research draft").fill("AI kya hai?");
  await page.getByRole("button", { name: "Send question" }).click();
  const log = page.getByRole("log");
  await expect(log).toContainText("catalog search");
  await expect(log).not.toContainText("No release source attached");
  await log.getByRole("button", { name: "Ask Ollama" }).click();
  await expect(log).toContainText("Local test answer");
  expect(sent.map((x) => x.engine)).toEqual(["catalog", "ollama"]);
  expect(sent.every((x) => x.question === "AI kya hai?" && x.localOnly && !x.allowClaude)).toBe(
    true,
  );
  await expect(page.locator("form").getByRole("button", { name: "Ollama" })).toBeVisible();
});
test("desktop research, comparison, artifact evidence, privacy and local sessions", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  const log = page.getByRole("log");
  await page.getByRole("button", { name: "Explore models" }).click();
  await expect(log).toContainText("Found 4");
  await log.getByRole("button", { name: /Qwen.*Inspect/ }).click();
  const inspector = page.locator("main aside").last();
  await expect(inspector).toContainText("Qwen2ForCausalLM");
  await inspector.getByRole("tab", { name: /Files/ }).click();
  await expect(inspector).toContainText("model.safetensors");
  await page.getByRole("button", { name: "Add a model" }).click();
  const picker = page.getByRole("dialog");
  await picker.getByLabel("Search releases").fill("flan");
  await picker.getByRole("button", { name: "Search", exact: true }).click();
  await expect(picker).toContainText("1 result");
  await picker.getByRole("button", { name: /flan.*Select/ }).click();
  await picker.getByRole("button", { name: "Done" }).click();
  await page.getByRole("button", { name: "Compare selected", exact: true }).click();
  await expect(log.getByRole("table")).toContainText("T5ForConditionalGeneration");
  await expect(log.getByRole("table")).toContainText("494,032,768");
  await log.getByLabel("Copy answer").last().click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("listed files");
  await page.getByRole("button", { name: "New session" }).click();
  await expect(log.getByRole("table")).toHaveCount(0);
  await page.getByRole("button", { name: "List models", exact: true }).click();
  await expect(log.getByRole("table")).toBeVisible();
  await page.getByRole("button", { name: "Clear session" }).click();
  await expect(page).toHaveURL("/workspace");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(picker.getByLabel(/Local only/)).toBeChecked();
  await expect(picker.getByLabel(/Anthropic/)).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Settings", exact: true })).toBeFocused();
  await page.reload();
  await expect(log.getByRole("table")).toHaveCount(0);
});
test("keyboard palette, mobile inspector tabs, drawers and private drafts", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/workspace");
  const draft = page.getByLabel("Your research draft");
  await draft.focus();
  await page.keyboard.press("Control+k");
  const command = page.getByLabel("Find a command");
  await expect(command).toBeFocused();
  await command.fill("Explain verification");
  await command.press("Enter");
  await expect(page.getByRole("log")).toContainText("SHA-256");
  await page.getByRole("tab", { name: "Conversation" }).press("ArrowRight");
  await page.getByRole("button", { name: /Qwen2.5/ }).click();
  await expect(page.getByRole("tabpanel", { name: "Evidence", exact: true })).toContainText(
    "Qwen2ForCausalLM",
  );
  await page.getByRole("tab", { name: "Conversation" }).click();
  await page.getByRole("button", { name: "Sessions and models" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Remove model 1" }).click();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+/");
  await expect(draft).toBeFocused();
  await draft.fill("Sample question");
  await expect(page).toHaveURL("/workspace");
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.getByRole("button", { name: "Inspect evidence" }).click();
  await expect(page.getByRole("dialog")).toContainText("Publisher snapshots");
});
test("stop, retry and safe text-only rendering", async ({ page }) => {
  let slow = true;
  await page.route("**/api/chat", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    if (slow) {
      await new Promise((resolve) => setTimeout(resolve, 950));
      return route.fulfill({ json: {} });
    }
    return route.fulfill({
      json: {
        engine: "catalog",
        provider: "Catalog interpreter",
        at: "2026-01-01T00:00:00Z",
        answer: "<b>literal text</b>",
        sources: [],
        sourceIds: [],
      },
    });
  });
  await page.goto("/workspace");
  await page.getByLabel("Your research draft").fill("Explain verification");
  await page.getByLabel("Send question").click();
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(page.getByRole("log")).toContainText("Generation stopped");
  slow = false;
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(page.getByRole("log")).toContainText("<b>literal text</b>");
  await expect(page.locator("article p b")).toHaveCount(0);
});

test("retry cannot send an earlier local question to Claude", async ({ page }) => {
  const bodies: Array<{ engine: string; question: string; allowClaude: boolean }> = [];
  await page.route("**/api/chat", async (route) => {
    if (route.request().method() === "GET")
      return route.fulfill({
        json: {
          catalog: true,
          ollama: false,
          claude: true,
          limits: { catalog: 1000, ollama: 100, claude: 1 },
        },
      });
    bodies.push(route.request().postDataJSON());
    return route.fulfill({
      json: {
        engine: "catalog",
        provider: "Catalog interpreter",
        at: "2026-01-01T00:00:00Z",
        answer: "Local reply",
        sources: [],
        sourceIds: [],
      },
    });
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Explore models" }).click();
  await expect(page.getByRole("log")).toContainText("Local reply");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByLabel(/Local only/).uncheck();
  await page.getByLabel(/Anthropic Claude/).check();
  await page.getByRole("button", { name: "Done" }).click();
  await page.getByRole("button", { name: "Retry" }).click();
  await expect.poll(() => bodies.length).toBe(2);
  expect(bodies.map((b) => b.engine)).toEqual(["catalog", "catalog"]);
  expect(bodies.every((b) => !b.allowClaude)).toBe(true);
});
