"use client";
import { useEffect } from "react";

// A streamed route can finish rendering after the router tried the fragment.
export default function GuideAnchor() {
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const key = location.hash.slice(1);
      if (!["source", "version", "file"].includes(key)) return;
      const target = document.getElementById(key);
      if (!target) return;
      const bounds = target.getBoundingClientRect();
      if (bounds.bottom <= 0 || bounds.top >= innerHeight)
        target.scrollIntoView({ block: "start", behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  return null;
}
