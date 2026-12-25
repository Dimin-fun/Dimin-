"use client";
import { useState, useEffect, useRef } from "react";
import { StatusIndicator } from "../ui/Feedback";
import s from "./DatabaseStatus.module.css";

/** @param {{onAccess?:(ready:boolean)=>void}} props */
export default function DatabaseStatus({ onAccess }) {
  const row = useRef(null);
  const [attempt, retry] = useState(0);
  const [state, setState] = useState("pending");
  useEffect(() => {
    if (!row.current) return;
    const controller = new AbortController();
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        fetch("/api/status/database", {
          cache: "no-store",
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(7500)]),
        })
          .then(async (r) => r.ok && (await r.json()).available === true)
          .then((ok) => {
            if (!controller.signal.aborted) {
              setState(ok ? "ready" : "unavailable");
              onAccess?.(ok);
            }
          })
          .catch(() => {
            if (!controller.signal.aborted) {
              setState("unavailable");
              onAccess?.(false);
            }
          });
      },
      { rootMargin: "180px" },
    );
    observer.observe(row.current);
    return () => {
      controller.abort();
      observer.disconnect();
    };
  }, [attempt, onAccess]);
  return (
    <div className={s.row} ref={row}>
      <StatusIndicator tone={state === "ready" ? "ready" : "neutral"}>
        {state === "pending"
          ? "Checking database…"
          : state === "ready"
            ? "Database available"
            : "Database unavailable"}
      </StatusIndicator>
      <button
        type="button"
        disabled={state === "pending"}
        onClick={() => {
          setState("pending");
          onAccess?.(false);
          retry((v) => v + 1);
        }}
      >
        {state === "ready" ? "Check again" : "Retry"}
      </button>
      <noscript>Enable JavaScript to check database access.</noscript>
    </div>
  );
}
