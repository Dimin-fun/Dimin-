import "server-only";
import { BodyError, readQuestion } from "../security/body";
import { databaseHealth } from "../db/health";
import { reservePaid } from "../security/rate";
import { labels, responseSchema, type Ask, type Reply } from "../../shared/chat";
import { interpret } from "./interpreter";
import { acquire } from "./limit";
import { generate, permitted, paidBudget, settings, status } from "./providers";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const error = (message: string, status: number, retry?: number) =>
  Response.json(
    { error: message },
    { status, headers: { ...headers, ...(retry ? { "Retry-After": String(retry) } : {}) } },
  );
export async function capabilities(request: Request, shared = false) {
  const info = await status(request.signal);
  // Older deployments can reserve a minute window without the paid function.
  // Check grants without spending a reservation or calling the provider.
  if (
    !info.claude ||
    !shared ||
    !process.env.APP_ORIGIN?.startsWith("https://") ||
    !(await databaseHealth(request.signal)).available
  ) {
    info.claude = false;
    info.limits.claude = 0;
  }
  return Response.json(info, { headers });
}
export async function chat(request: Request, shared = false) {
  let input: Ask;
  try {
    input = await readQuestion(request);
  } catch (reason) {
    return error(
      "Check the question and selected revisions.",
      reason instanceof BodyError ? reason.status : 400,
    );
  }
  const options = settings(),
    engine = permitted(input, options);
  const limit = acquire(engine, options.limits[engine]);
  if (!limit.release) return error(limit.reason, 429, limit.retry);
  const controller = new AbortController();
  const signal = AbortSignal.any([
    request.signal,
    controller.signal,
    AbortSignal.timeout(45000),
  ]);
  const release = limit.release;
  const finish = () => {
    controller.abort();
    release();
  };
  let base: Reply;
  try {
    base = await interpret(input, signal);
  } catch {
    finish();
    return error(
      "Selected evidence unavailable. Check the release or remove it and retry.",
      503,
      5,
    );
  }
  const fallback = (reason: string) =>
    responseSchema.parse({
      ...base,
      fallback: labels[input.engine] + " · " + reason + " Using the catalog interpreter.",
    });
  if (engine === "catalog") {
    finish();
    return Response.json(
      engine === input.engine
        ? base
        : fallback(
            input.localOnly && input.engine === "claude"
              ? "Local only is on."
              : "Provider unavailable or consent missing.",
          ),
      { headers },
    );
  }
  if (engine === "claude") {
    try {
      if (!shared) throw new Error("Shared counter required");
      const decision = await reservePaid(request, signal, paidBudget());
      if (decision === "busy") {
        finish();
        return error("Busy", 429, 60);
      }
      if (decision === "budget") {
        finish();
        return error(
          "Daily Claude limit reached. Use the catalog interpreter.",
          429,
          Math.ceil((86400000 - (Date.now() % 86400000)) / 1000),
        );
      }
    } catch {
      finish();
      return Response.json(fallback("Budget check unavailable."), { headers });
    }
  }
  async function answer(emit: (s: string) => void) {
    let output = "";
    let emitted = 0;
    try {
      for await (const text of generate(input, base, signal)) {
        signal.throwIfAborted();
        if (output.length + text.length > 8192) throw new Error("Limit");
        output += text;
        // Hold an exact question prefix until there is an actual answer to show.
        if (emitted || !input.question.startsWith(output.trimStart())) {
          emit(output.slice(emitted));
          emitted = output.length;
        }
      }
      if (!output.trim()) throw new Error("No text");
      if (output.trim() === input.question)
        return fallback("The model repeated the question without answering it.");
      if (!emitted) emit(output);
      return responseSchema.parse({
        ...base,
        engine,
        provider: labels[engine],
        answer: output.trim(),
        at: new Date().toISOString(),
      });
    } catch (cause) {
      return fallback(
        signal.aborted || (cause instanceof Error && cause.name === "TimeoutError")
          ? "Response timed out."
          : "Provider failed or returned an incomplete response.",
      );
    } finally {
      release();
    }
  }
  if (!request.headers.get("accept")?.includes("application/x-ndjson")) {
    try {
      return Response.json(await answer(() => {}), { headers });
    } finally {
      finish();
    }
  }
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(out) {
      const send = (event: unknown) => {
        if (!controller.signal.aborted)
          out.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      };
      try {
        const response = await answer((text) => send({ type: "delta", text }));
        send({ type: "done", response });
        if (!controller.signal.aborted) out.close();
      } finally {
        finish();
      }
    },
    cancel: finish,
  });
  return new Response(stream, {
    headers: {
      ...headers,
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "X-Accel-Buffering": "no",
    },
  });
}
