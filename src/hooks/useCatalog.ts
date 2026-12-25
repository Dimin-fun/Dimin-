"use client";
import { useEffect, useState } from "react";
import type { Envelope } from "@/shared/explorer";
type Result<T> = {
  url: string;
  value?: Envelope<T>;
  message?: string;
  retryable?: boolean;
  busy?: boolean;
};
export function useCatalog<T>(url: string, poll = false) {
  const [result, set] = useState<Result<T>>({ url: "" });
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (!url) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | undefined;
    let delay = 30000;
    function stop() {
      clearTimeout(timer);
      controller?.abort();
    }
    async function load() {
      stop();
      const current = new AbortController();
      controller = current;
      if (!navigator.onLine) {
        set({ url, message: "Offline. Reconnect to refresh the catalog.", retryable: true });
        return;
      }
      set((last) => ({ url, busy: true, value: last.url === url ? last.value : undefined }));
      let wait = delay;
      try {
        const response = await fetch(url, {
          signal: AbortSignal.any([current.signal, AbortSignal.timeout(9000)]),
          cache: "no-store",
        });
        if (current.signal.aborted) return;
        if (!response.ok) {
          const retryable = [408, 429, 503, 504].includes(response.status);
          wait = Math.min(
            120000,
            Math.max(delay, 1000 * Number(response.headers.get("Retry-After") || 0)),
          );
          set({
            url,
            retryable,
            message:
              response.status === 400
                ? "Invalid filters or identifier. Check your link."
                : response.status === 404
                  ? "This model or revision was not found."
                  : response.status === 429
                    ? "The catalog is busy. Try again shortly."
                    : response.status === 504
                      ? "Catalog request timed out."
                      : "Catalog unavailable. Try again shortly.",
          });
          if (!retryable) return;
          delay = Math.min(120000, delay * 2);
        } else {
          const value: Envelope<T> = await response.json();
          if (current.signal.aborted) return;
          set({ url, value });
          wait = delay = 30000;
        }
      } catch {
        if (current.signal.aborted) return;
        set({
          url,
          retryable: true,
          message: navigator.onLine
            ? "Network unavailable or request timed out."
            : "Offline. Reconnect to refresh the catalog.",
        });
        delay = Math.min(120000, delay * 2);
      }
      if (poll && !document.hidden) timer = setTimeout(load, wait);
    }
    function visibility() {
      if (document.hidden) stop();
      else void load();
    }
    // Let cleanup cancel a superseded mount before dispatching its request.
    timer = setTimeout(load, 0);
    if (poll) document.addEventListener("visibilitychange", visibility);
    window.addEventListener("online", load);
    window.addEventListener("offline", load);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("online", load);
      window.removeEventListener("offline", load);
    };
  }, [url, poll, attempt]);
  return { ...(result.url === url ? result : { url }), retry: () => retry((a) => a + 1) };
}
export function updateQuery(changes: Record<string, string | undefined>) {
  const url = new URL(location.href);
  for (const [key, value] of Object.entries(changes)) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  window.history.pushState(null, "", url);
}
