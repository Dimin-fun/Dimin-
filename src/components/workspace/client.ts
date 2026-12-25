import { packet, responseSchema, type Ask, type Reply } from "@/shared/chat";

export async function requestAnswer(
  input: Ask,
  controller: AbortController,
  progress: (text: string) => void,
): Promise<Reply> {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/x-ndjson" },
    body: JSON.stringify(input),
    signal: AbortSignal.any([controller.signal, AbortSignal.timeout(55000)]),
    cache: "no-store",
  });
  if (!response.ok) {
    if (response.status === 403)
      throw new Error(
        "This address is blocked. Open DIMIN at the configured app address and try again.",
      );
    if (response.status === 429) {
      const wait = Number(response.headers.get("Retry-After"));
      throw new Error(
        wait > 60
          ? "Daily usage limit reached. Try the catalog or return after midnight UTC."
          : "Engine busy. Retry in a few seconds.",
      );
    }
    throw new Error(
      response.status === 503
        ? "Selected release unavailable. Remove it or retry."
        : "Question unavailable. Check your selection or try again.",
    );
  }
  if (!response.headers.get("content-type")?.includes("application/x-ndjson"))
    return responseSchema.parse(await response.json());
  const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "",
    answer = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += value;
      if (buffer.length > 131072) throw new Error("Oversized response");
      let end;
      while ((end = buffer.indexOf("\n")) >= 0) {
        const event = packet.parse(JSON.parse(buffer.slice(0, end)));
        buffer = buffer.slice(end + 1);
        if (event.type === "done") return event.response;
        answer += event.text;
        if (answer.length > 8192) throw new Error("Oversized response");
        progress(answer);
      }
    }
  } finally {
    await reader.cancel();
  }
  throw new Error("The response ended early. Retry the question.");
}
