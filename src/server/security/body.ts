import "server-only";
import { readJson } from "../../shared/readJson";
import { ask } from "../../shared/chat";

export class BodyError extends Error {
  constructor(public status: number) {
    super("Body rejected");
  }
}
export async function readQuestion(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) throw new BodyError(400);
  const data = new Uint8Array(32768);
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(5000)]);
  const cancel = () => {
    void reader.cancel().catch(() => {});
  };
  signal.addEventListener("abort", cancel, { once: true });
  let offset = 0;
  try {
    signal.throwIfAborted();
    for (;;) {
      const { done, value } = await reader.read();
      signal.throwIfAborted();
      if (done) break;
      if (offset + value.length > data.length) {
        cancel();
        throw new BodyError(413);
      }
      data.set(value, offset);
      offset += value.length;
    }
    return ask.parse(readJson(data.subarray(0, offset)));
  } catch (error) {
    if (signal.aborted) throw new BodyError(408);
    throw error;
  } finally {
    signal.removeEventListener("abort", cancel);
    reader.releaseLock();
  }
}

// Enforce a decoded byte ceiling even for compressed or chunked streams.
export function boundedProvider(response: Response, limit: number) {
  if (!response.ok || !response.body) {
    void response.body?.cancel().catch(() => {});
    throw new Error("Provider unavailable");
  }
  let size = 0;
  return new Response(
    response.body.pipeThrough(
      new TransformStream<Uint8Array, Uint8Array>({
        transform(chunk, out) {
          size += chunk.length;
          if (size > limit) throw new Error("Provider response limit");
          out.enqueue(chunk);
        },
      }),
    ),
    {
      headers: {
        "Content-Type": response.headers.get("content-type") ?? "application/octet-stream",
      },
    },
  );
}
