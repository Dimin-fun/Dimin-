import "server-only";
import type { Engine } from "../../shared/chat";
type Counter = { day: string; active: number; used: number };
const counters = new Map<Engine, Counter>();
export function acquire(engine: Engine, max: number, now = new Date()) {
  const day = now.toISOString().slice(0, 10);
  const counter = counters.get(engine) ?? { day, used: 0, active: 0 };
  if (counter.day !== day) {
    counter.day = day;
    counter.used = 0;
  }
  if (counter.used >= max)
    return {
      reason: "Daily limit reached. Try after midnight UTC.",
      retry: Math.ceil((Date.parse(day) + 86400000 - now.getTime()) / 1000),
    };
  if (counter.active >= (engine === "catalog" ? 12 : engine === "ollama" ? 1 : 3))
    return { reason: "Engine busy. Try again shortly.", retry: 5 };
  counters.set(engine, counter);
  counter.active++;
  counter.used++;
  let released = false;
  return {
    release: () => {
      if (!released) counter.active--;
      released = true;
    },
  };
}
