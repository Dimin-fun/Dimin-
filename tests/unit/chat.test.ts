import { afterEach, it, expect, vi } from "vitest";
import { requestAnswer } from "../../src/components/workspace/client";
import * as rate from "../../src/server/security/rate";
import { workspaceDefault } from "../../src/server/ai/providers";
import { chat } from "../../src/server/ai/chat";
import { acquire } from "../../src/server/ai/limit";
import { registry } from "../../src/server/ai/registry";
import { ask, responseSchema } from "../../src/shared/chat";
import { interpret } from "../../src/server/ai/interpreter";

const signal = new AbortController().signal;
const post = (payload: unknown, stream = false, shared = false) =>
  chat(
    new Request("http://localhost/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: stream ? "application/x-ndjson" : "application/json",
      },
      body: JSON.stringify(payload),
    }),
    shared,
  );
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
it("explains an origin denial and accepts the same question after recovery", async () => {
  const input = ask.parse({ question: "hi" });
  const network = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ error: { code: "ORIGIN_DENIED" } }, { status: 403 }))
    .mockResolvedValueOnce(Response.json(await interpret(input, signal)));
  vi.stubGlobal("fetch", network);
  const submit = () => requestAnswer(input, new AbortController(), vi.fn());
  await expect(submit()).rejects.toThrow("configured app address");
  await expect(submit()).resolves.toMatchObject({
    engine: "catalog",
    answer: expect.stringContaining("Hi!"),
  });
});
function enableClaude() {
  vi.stubEnv("AI_MODE", "claude");
  vi.stubEnv("ANTHROPIC_MODEL", "claude-sonnet-4-6");
  vi.stubEnv("ANTHROPIC_API_KEY", "private-test-key");
  vi.stubEnv("AI_DAILY_BUDGET_CENTS", "40");
  vi.stubEnv("RATE_LIMIT_SECRET", "s".repeat(32));
  vi.stubEnv("VERCEL_ENV", undefined);
}
function enableLocal() {
  vi.stubEnv("AI_MODE", "ollama");
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("VERCEL", undefined);
  vi.stubEnv("VERCEL_ENV", undefined);
  vi.stubEnv("OLLAMA_MODEL", "local-test");
  vi.stubEnv("OLLAMA_BASE_URL", "http://127.0.0.1:11434");
}
it("only defaults to explicitly configured local Ollama in development", () => {
  enableLocal();
  expect(workspaceDefault()).toBe("ollama");
  vi.stubEnv("AI_MODE", undefined);
  expect(workspaceDefault()).toBe("catalog");
  vi.stubEnv("AI_MODE", "ollama");
  vi.stubEnv("NODE_ENV", "production");
  expect(workspaceDefault()).toBe("catalog");
  enableClaude();
  expect(workspaceDefault()).toBe("catalog");
});
it("does not feed catalog command suggestions to an open-ended Ollama prompt", async () => {
  enableLocal();
  const network = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ models: [{ name: "local-test", size: 1100 }] }))
    .mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          message: { content: JSON.stringify({ topic: "AI", answer: "A test answer" }) },
          done: true,
        }) + "\n",
      ),
    );
  vi.stubGlobal("fetch", network);
  const question = "AI kya hai?";
  const reply = await (await post({ engine: "ollama", question })).json();
  expect(reply.engine).toBe("ollama");
  const message = JSON.parse(network.mock.calls[1][1].body).messages.at(-1).content;
  expect(message).toBe(question);
});
it("does not stream an exact question echo as a successful answer", async () => {
  enableLocal();
  const question = "What is AI?";
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(Response.json({ models: [{ name: "local-test", size: 1100 }] }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            message: { content: JSON.stringify({ topic: "AI", answer: question }) },
            done: true,
          }) + "\n",
        ),
      ),
  );
  const res = await post({ engine: "ollama", question }, true);
  const events = (await res.text())
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  expect(events).toHaveLength(1);
  expect(events[0].response.engine).toBe("catalog");
  expect(events[0].response.fallback).toContain("repeated the question");
});
it("works without credentials and binds tool output to catalog evidence", async () => {
  const rows = await registry(signal).lookupModel({ q: "" });
  const ids = rows.slice(0, 2).map((r) => r.key);
  const run = (question: string) => interpret(ask.parse({ question, selections: ids }), signal);
  const pair = await run("Compare revisions");
  expect(pair.sourceIds).toEqual(ids);
  expect(pair.panel?.kind).toBe("comparison");
  expect((await run("List artifacts")).panel?.kind).toBe("files");
  expect((await run("License")).answer).toContain("Apache 2.0");
  expect((await run("Show metadata")).sources[0].publisher).toBe(rows[0].publisher);
  expect((await run("Explain verification")).panel?.kind).toBe("verification");
  expect(responseSchema.safeParse({ ...pair, sourceIds: ["foreign"] }).success).toBe(false);
  expect(
    responseSchema.safeParse({ ...pair, panel: { kind: "code", text: "untrusted" } }).success,
  ).toBe(false);
  expect(
    responseSchema.safeParse({ ...pair, panel: { kind: "models", ids: [rows[2].key] } })
      .success,
  ).toBe(false);
  await expect(
    registry(signal).lookupModel({ q: "hello", host: "untrusted" }),
  ).rejects.toThrow();
  await expect(registry(signal).compareRevisions({ ids: [ids[0], ids[0]] })).rejects.toThrow();
});
it("blocks remote inference without explicit consent, including retries", async () => {
  enableClaude();
  const network = vi.fn();
  vi.stubGlobal("fetch", network);
  for (const options of [
    { localOnly: true, allowClaude: true },
    { localOnly: false },
    { localOnly: true },
  ]) {
    const r = await post({ question: "Search Qwen", engine: "claude", ...options });
    const reply = await r.json();
    expect(reply.engine).toBe("catalog");
    expect(reply.fallback).toContain("Claude");
    expect(reply.sources).toHaveLength(1);
  }
  expect(network).not.toHaveBeenCalled();
});
it("uses SDK streaming with only a trusted source set and no credential reflection", async () => {
  enableClaude();
  vi.spyOn(rate, "reservePaid").mockResolvedValue("allowed");
  const data = [
    {
      type: "message_start",
      message: {
        id: "msg_test",
        type: "message",
        model: "claude-sonnet-4-6",
        role: "assistant",
        content: [],
      },
    },
    { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
    {
      type: "content_block_delta",
      index: 0,
      delta: { type: "text_delta", text: "Plain text" },
    },
    { type: "content_block_stop", index: 0 },
    { type: "message_delta", delta: { stop_reason: "end_turn" } },
    { type: "message_stop" },
  ]
    .map((e) => "event: " + e.type + "\ndata: " + JSON.stringify(e) + "\n\n")
    .join("");
  const mock = vi.fn(
    async () => new Response(data, { headers: { "content-type": "text/event-stream" } }),
  );
  vi.stubGlobal("fetch", mock);
  const res = await post(
    { engine: "claude", question: "Search Qwen", localOnly: false, allowClaude: true },
    true,
    true,
  );
  const text = await res.text();
  expect(mock).toHaveBeenCalledOnce();
  expect(text).toContain("Plain text");
  expect(text).toContain("Anthropic Claude");
  expect(text).not.toContain("private-test-key");
  expect(JSON.parse(text.trim().split("\n").at(-1)!).response.engine).toBe("claude");
});
it("keeps failure and timeout fallbacks on the catalog", async () => {
  enableLocal();
  for (const error of [new DOMException("Slow", "TimeoutError"), new Error("Bad response")]) {
    const mock = vi.fn().mockRejectedValue(error);
    vi.stubGlobal("fetch", mock);
    const reply = await (await post({ question: "Search Qwen", engine: "ollama" })).json();
    expect(reply.engine).toBe("catalog");
    expect(reply.fallback).toContain("Ollama");
    expect(mock).toHaveBeenCalledOnce();
    expect(mock.mock.calls[0][0]).toBe("http://127.0.0.1:11434/api/tags");
  }
});
it("prevents cloud-backed Ollama and refuses unconfigured model IDs", async () => {
  enableLocal();
  const mock = vi.fn(async () =>
    Response.json({
      models: [{ name: "local-test", size: 1, remote_host: "https://remote.invalid" }],
    }),
  );
  vi.stubGlobal("fetch", mock);
  const r = await post({ question: "Explain verification", engine: "ollama" });
  expect((await r.json()).engine).toBe("catalog");
  expect(mock).toHaveBeenCalledOnce();
});
it("rejects unknown fields, empty questions and excessive request sizes", async () => {
  for (const body of [
    { question: "" },
    { question: "x".repeat(2001) },
    { question: "x".repeat(20000) }, // Within the byte cap but over the character limit.
    { question: "a", provider: "x" },
    { question: "ok", selections: ["unknown"] },
  ])
    expect((await post(body)).status).toBe(400);
});
it("limits concurrency separately from UTC-day admission", () => {
  const today = new Date("2030-02-01T12:00:00Z");
  const entry = acquire("ollama", 2, today);
  expect(acquire("ollama", 2, today).retry).toBe(5);
  entry.release!();
  acquire("ollama", 2, today).release!();
  expect(acquire("ollama", 2, today).retry).toBe(43200);
  const nextDay = acquire("ollama", 2, new Date("2030-02-02"));
  expect(nextDay.release).toBeDefined();
  nextDay.release!();
});

it("streams validated Ollama answer fragments, ignores thinking fields and handles split escapes", async () => {
  enableLocal();
  const tags = Response.json({ models: [{ name: "local-test", size: 1100 }] });
  const body = JSON.stringify({ topic: "internal topic", answer: 'A "quoted" answer' });
  const pieces = [...body].map((content) =>
    JSON.stringify({ message: { content, thinking: "discard-this" }, done: false }),
  );
  pieces.push(JSON.stringify({ message: { content: "" }, done: true, done_reason: "stop" }));
  const mock = vi
    .fn()
    .mockResolvedValueOnce(tags)
    .mockResolvedValueOnce(new Response(pieces.join("\n") + "\n"));
  vi.stubGlobal("fetch", mock);
  const res = await post(
    { question: "Explain verification", engine: "ollama", localOnly: true },
    true,
  );
  const text = await res.text();
  expect(res.status).toBe(200);
  expect(text).not.toContain("discard-this");
  expect(text).not.toContain("internal topic");
  const events = text
    .trim()
    .split("\n")
    .map((s) => JSON.parse(s));
  expect(
    events
      .slice(0, -1)
      .map((e) => e.text)
      .join(""),
  ).toBe('A "quoted" answer');
  expect(events.at(-1).response.engine).toBe("ollama");
  expect(mock).toHaveBeenCalledTimes(2);
});
it("fails closed for paid use without production quota storage", async () => {
  enableClaude();
  vi.stubEnv("DATABASE_URL", "");
  vi.stubEnv("NODE_ENV", "production");
  const network = vi.fn();
  vi.stubGlobal("fetch", network);
  const res = await post({
    engine: "claude",
    question: "list models",
    localOnly: false,
    allowClaude: true,
  });
  expect((await res.json()).fallback).toContain("Budget check unavailable");
  expect(network).not.toHaveBeenCalled();
});
it("supports short names without inventing a model", async () => {
  const result = await interpret(ask.parse({ question: "Compare Qwen and SmolLM2" }), signal);
  expect(result.panel?.kind).toBe("comparison");
  expect(
    (await interpret(ask.parse({ question: "search definitely-unlisted" }), signal)).sources,
  ).toHaveLength(0);
});
