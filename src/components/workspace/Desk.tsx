"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useLayoutEffect, useEffectEvent } from "react";
import { useDraft } from "@/state/draft";
import { Mark } from "@/components/brand/Wordmark";
import Icon from "@/components/ui/Icon";
import { Drawer, Modal } from "@/components/ui/Overlays";
import { useCatalog } from "@/hooks/useCatalog";
import {
  labels,
  providersSchema,
  selections,
  type Engine,
  type Providers,
} from "@/shared/chat";
import type { Listing } from "@/shared/explorer";
import { Inspector, Picker, useDetail } from "./Collection";
import { requestAnswer } from "./client";
import Results, { type Turn, Sprig } from "./Results";
import Draft from "./Draft";
import Welcome from "./Welcome";
import s from "@/app/workspace/Workspace.module.css";

type Saved = { id: number; turns: Turn[]; keys: string[] };
type Dialog = "sessions" | "settings" | "commands" | "picker" | "evidence" | null;
function selectKeys(keys: string[]) {
  const url = new URL(location.href);
  if (keys.length) url.searchParams.set("models", keys.join(","));
  else url.searchParams.delete("models");
  window.history.replaceState(null, "", url);
}
export default function Desk({ initialEngine }: { initialEngine: "catalog" | "ollama" }) {
  const params = useSearchParams();
  const ids = selections.safeParse(params.get("models")?.split(",") ?? []);
  const keys = ids.data ?? [];
  const [dialog, open] = useState<Dialog>(null);
  const [filter, search] = useState("");
  const [tab, changeTab] = useState(0);
  const [choice, change] = useState<Engine>();
  const [info, setInfo] = useState<Providers>();
  const [statusFailed, fail] = useState(false);
  const preferred = choice ?? initialEngine;
  const offline = preferred === "ollama" && (statusFailed || info?.ollama === false);
  const engine = offline ? "catalog" : preferred;
  const [attempt, refresh] = useState(0);
  const [local, privacy] = useState(true);
  const [retain, remember] = useState(true);
  const [prior, history] = useState<Saved[]>([]);
  const [id, session] = useState(0);
  const serial = useRef(0);
  const [turns, set] = useState<Turn[]>([]);
  const [busy, loading] = useState(false);
  const [target, focus] = useState("");
  const current = target || keys[0];
  const first = useDetail(keys[0]),
    second = useDetail(keys[1]);
  const extra = useDetail(current && !keys.includes(current) ? current : undefined);
  const record = current === keys[0] ? first : current === keys[1] ? second : extra;
  const suggestions = useCatalog<Listing>("/api/models?source=publisher");
  const input = useRef<HTMLTextAreaElement>(null);
  const commandInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (dialog === "commands") commandInput.current?.focus();
  }, [dialog]);
  const feed = useRef<HTMLDivElement>(null);
  const active = useRef<AbortController | null>(null);
  const write = useDraft((d) => d.setQuestion);
  const close = () => open(null);
  const settings = () => open("settings");
  const palette = () => {
    search("");
    open("commands");
  };
  useEffect(() => {
    const abort = new AbortController();
    const start = setTimeout(() => {
      fetch("/api/chat", {
        signal: AbortSignal.any([abort.signal, AbortSignal.timeout(6000)]),
        cache: "no-store",
      })
        .then(async (r) => {
          if (!r.ok) throw new Error();
          const available = providersSchema.parse(await r.json());
          if (!abort.signal.aborted) {
            setInfo(available);
            fail(false);
            // Never reactivate a remote engine after a failed status check.
            if (!available.claude) change((mode) => (mode === "claude" ? "catalog" : mode));
          }
        })
        .catch(() => {
          if (!abort.signal.aborted) {
            fail(true);
            setInfo(undefined);
            change((mode) => (mode === "claude" ? "catalog" : mode));
          }
        });
    }, 0);
    return () => {
      clearTimeout(start);
      abort.abort();
    };
  }, [attempt]);
  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => {
    const list = feed.current;
    const newest = list?.lastElementChild;
    if (list && newest && tab === 0 && turns.length) {
      const start =
        list.scrollTop + newest.getBoundingClientRect().top - list.getBoundingClientRect().top;
      list.scrollTop = Math.max(0, start - 12);
    }
  }, [turns, tab]);
  function choose(key: string) {
    const remove = keys.includes(key);
    const next = remove ? keys.filter((x) => x !== key) : [...keys, key];
    if (next.length > 2) return;
    selectKeys(next);
    focus(remove ? next[0] || "" : key);
  }
  function inspect(key: string) {
    if (!keys.includes(key) && keys.length < 2) choose(key);
    focus(key);
    if (matchMedia("(max-width: 760px)").matches) changeTab(1);
    else if (matchMedia("(max-width: 1199px)").matches) open("evidence");
  }
  function stop() {
    if (!active.current) return;
    active.current.abort();
    active.current = null;
    loading(false);
    set((all) =>
      all.map((t, i) =>
        i === all.length - 1 ? { ...t, partial: "", error: "Generation stopped." } : t,
      ),
    );
  }
  function switchSession(saved?: Saved, clear = false) {
    if (active.current) {
      active.current.abort();
      active.current = null;
      loading(false);
    }
    if (retain) {
      const finished = turns.filter((t) => t.reply || t.error);
      history((old) =>
        [
          ...(!clear && finished.length ? [{ id, keys, turns: finished }] : []),
          ...old.filter((x) => x.id !== saved?.id && x.id !== id),
        ].slice(0, 7),
      );
    }
    session(saved?.id ?? ++serial.current);
    set(saved?.turns ?? []);
    selectKeys(saved?.keys ?? []);
    focus("");
    write("");
    changeTab(0);
    close();
  }
  async function send(
    question: string,
    retry?: { turn: Turn; replace: boolean; override?: "ollama" },
  ) {
    if (active.current || !question.trim()) return;
    close();
    changeTab(0);
    const control = new AbortController();
    active.current = control;
    loading(true);
    // Retrying a private question can never upgrade it to cloud inference.
    const priorEngine = retry?.turn.engine;
    const chosen = retry?.turn.keys ?? keys;
    const mode =
      retry?.override ??
      (priorEngine && engine === "claude" && priorEngine !== "claude" ? priorEngine : engine);
    const turn: Turn = { question: question.trim(), keys: chosen, engine: mode };
    if (!priorEngine) write("");
    set((old) => [...(retry?.replace ? old.slice(0, -1) : old).slice(-19), turn]);
    function update(patch: Partial<Turn>) {
      if (active.current === control)
        set((old) => [...old.slice(0, -1), { ...turn, ...patch }]);
    }
    try {
      const reply = await requestAnswer(
        {
          engine: mode,
          localOnly: local || mode !== "claude",
          allowClaude: !local && mode === "claude",
          question: turn.question,
          selections: chosen,
        },
        control,
        (partial) => update({ partial }),
      );
      update({ reply });
    } catch (error) {
      if (!control.signal.aborted)
        update({
          error: !navigator.onLine
            ? "Offline. Reconnect and retry."
            : error instanceof Error && error.name === "TimeoutError"
              ? "Request timed out."
              : error instanceof Error && error.name === "Error"
                ? error.message
                : "The response could not be validated. Try again.",
        });
    } finally {
      if (active.current === control) {
        active.current = null;
        loading(false);
      }
    }
  }
  function compare() {
    if (keys.length === 2) void send("Compare revisions");
    else open("picker");
  }
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (dialog === "commands") close();
      else palette();
    }
    if (dialog) return;
    if (e.key === "Escape" && busy) stop();
    if ((e.ctrlKey || e.metaKey) && e.key === "/") {
      e.preventDefault();
      input.current?.focus();
    }
  });
  useLayoutEffect(() => {
    const handler = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);
  const commands = [
    "New session",
    "Choose models",
    "Compare revisions",
    "Explain verification",
    "List artifacts",
    "Settings and privacy",
    "Clear session",
    ...(busy ? ["Stop generation"] : []),
    ...keys.map((_, i) => "Remove model " + (i + 1)),
  ].filter(
    (name) =>
      name.toLowerCase().includes(filter.trim().toLowerCase()) &&
      (!busy ||
        !["Compare revisions", "Explain verification", "List artifacts"].includes(name)),
  );
  function runCommand(name: string) {
    close();
    switch (name) {
      case "New session":
        return switchSession();
      case "Choose models":
        return open("picker");
      case "Compare revisions":
        return compare();
      case "Explain verification":
      case "List artifacts":
        return send(name);
      case "Settings and privacy":
        return settings();
      case "Clear session":
        return switchSession(undefined, true);
      case "Stop generation":
        return stop();
      default:
        return choose(keys[Number(name.slice(-1)) - 1]);
    }
  }
  const inspector = (
    <Inspector
      keys={keys}
      choose={choose}
      focus={current}
      setFocus={focus}
      record={record}
      suggestions={suggestions.value?.data.items ?? []}
    />
  );
  const side = (
    <div className={s.side}>
      <div className={s.brand}>
        <Mark small />
        Dimin
      </div>
      <button className={s.new} onClick={() => switchSession()}>
        <Icon name="plus" />
        New session
      </button>
      <button onClick={() => open("picker")}>
        <Icon name="books" />
        Model library
      </button>
      <h3>Selected models</h3>
      {keys.map((key, i) => (
        <div key={key} className={s.chosen}>
          <button
            onClick={() => {
              close();
              inspect(key);
            }}
          >
            {[first, second][i]?.value?.data.name ?? "Model " + (i + 1)}
            <small>{key.split(".")[2].slice(0, 9)}</small>
          </button>
          <button aria-label={"Remove model " + (i + 1)} onClick={() => choose(key)}>
            <Icon name="close" size={16} />
          </button>
        </div>
      ))}
      {keys.length < 2 ? (
        <button className={s.add} onClick={() => open("picker")}>
          <Icon name="plus" size={16} />
          Add a model
        </button>
      ) : (
        <button disabled={busy} onClick={compare}>
          <Icon name="pulse" />
          Compare selected
        </button>
      )}
      <h3>Recent sessions</h3>
      {turns.length > 0 && <div className={s.current}>{turns[0].question}</div>}
      {!prior.length && !turns.length && (
        <small>
          {retain
            ? "Sessions stay in this tab until you leave or reload."
            : "Recent sessions are off."}
        </small>
      )}
      {prior.map((saved) => (
        <button key={saved.id} onClick={() => switchSession(saved)}>
          <span className={s.truncated}>{saved.turns[0].question}</span>
        </button>
      ))}
      <div className={s.bottom}>
        <button onClick={settings}>
          <Icon name="menu" size={17} />
          Settings
        </button>
        <Link href="/library">Browse library ↗</Link>
        <Link href="/docs#source">Open the guide</Link>
      </div>
    </div>
  );
  return (
    <div className={s.desk}>
      <aside aria-label="Sessions and library" className={s.sidebar}>
        {side}
      </aside>
      <section className={s.center} aria-label="Research workspace">
        <div className={s.top}>
          <button
            className={s.compact}
            aria-label="Sessions and models"
            onClick={() => open("sessions")}
          >
            <Icon name="menu" />
          </button>
          <h1>Research workspace</h1>
          <Link
            className={"action secondary " + s.guide}
            href="/docs#source"
            aria-label="Open the guide"
          >
            <Icon name="guide" size={17} />
          </Link>
          <button
            className={s.tablet}
            aria-label="Inspect evidence"
            onClick={() => open("evidence")}
          >
            <Icon name="books" />
          </button>
          <button
            aria-label="Command palette · Ctrl K"
            aria-keyshortcuts="Control+k Meta+k"
            title="Command palette"
            onClick={palette}
          >
            <kbd>Ctrl K</kbd>
          </button>
        </div>
        <div className={s.mobileTabs} role="tablist" aria-label="Workspace views">
          {["Conversation", "Evidence"].map((name, i) => (
            <button
              id={"desk-tab-" + i}
              key={name}
              role="tab"
              aria-controls={"desk-panel-" + i}
              aria-selected={tab === i}
              tabIndex={tab === i ? 0 : -1}
              onClick={() => changeTab(i)}
              onKeyDown={(e) => {
                if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
                  e.preventDefault();
                  changeTab(1 - i);
                  document.getElementById("desk-tab-" + (1 - i))?.focus();
                }
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <div
          id="desk-panel-0"
          className={s.thread}
          data-hidden={tab !== 0}
          role="tabpanel"
          aria-label="Conversation"
        >
          <div className={s.bar}>
            <button onClick={settings}>
              <Sprig moving={busy} />
              {labels[engine]}
            </button>
            {turns.length ? (
              <button onClick={() => switchSession(undefined, true)}>Clear session</button>
            ) : (
              <button onClick={settings}>
                {local ? "Local only" : engine === "claude" ? "Remote AI" : "Cloud allowed"}
              </button>
            )}
          </div>
          {!ids.success && (
            <p role="alert">Invalid selection link. Choose a release from the library.</p>
          )}
          <div ref={feed} className={s.feed} role="log" aria-label="Conversation messages">
            {!turns.length ? (
              <Welcome send={send} compare={compare} />
            ) : (
              turns.map((t, i) => (
                <Results
                  key={i}
                  turn={t}
                  busy={busy}
                  retry={() => send(t.question, { turn: t, replace: i === turns.length - 1 })}
                  askOllama={
                    info?.ollama &&
                    engine === "catalog" &&
                    t.reply?.engine === "catalog" &&
                    !t.reply.fallback
                      ? () => {
                          change("ollama");
                          void send(t.question, {
                            turn: t,
                            replace: i === turns.length - 1,
                            override: "ollama",
                          });
                        }
                      : undefined
                  }
                  inspect={inspect}
                />
              ))
            )}
          </div>
          {keys.length > 0 && (
            <div className={s.context}>
              {keys.map((key, i) => (
                <button key={key} onClick={() => inspect(key)}>
                  {[first, second][i].value?.data.name ?? "Model " + (i + 1)}
                </button>
              ))}
              <button onClick={() => open("picker")}>Edit</button>
            </div>
          )}
          <Draft
            offline={offline}
            busy={busy}
            engine={engine}
            send={send}
            input={input}
            settings={settings}
            stop={stop}
          />
        </div>
        <div
          className={s.mobileEvidence}
          role="tabpanel"
          aria-label="Evidence"
          id="desk-panel-1"
          data-hidden={tab !== 1}
        >
          {tab === 1 && inspector}
        </div>
      </section>
      <aside aria-label="Model evidence" className={s.sidebar}>
        {inspector}
      </aside>
      <Drawer title="Sessions and models" open={dialog === "sessions"} onClose={close}>
        {side}
      </Drawer>
      <Drawer title="Release inspector" open={dialog === "evidence"} onClose={close}>
        {inspector}
      </Drawer>
      <Modal title="Model library" open={dialog === "picker"} onClose={close}>
        <Picker keys={keys} choose={choose} />
        <button className="action mt-4" onClick={close}>
          Done
        </button>
      </Modal>
      <Modal title="Commands" open={dialog === "commands"} onClose={close}>
        <div className={s.pop}>
          <input
            type="search"
            ref={commandInput}
            aria-label="Find a command"
            placeholder="Find a command"
            value={filter}
            onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && commands[0]) {
                close();
                runCommand(commands[0]);
              }
            }}
          />
          {commands.map((c) => (
            <button
              key={c}
              onClick={() => {
                close();
                runCommand(c);
              }}
            >
              {c}
            </button>
          ))}
          {!commands.length && <small>No matching command</small>}
          <small>Ctrl / or ⌘ / focuses the question. Escape stops generation.</small>
        </div>
      </Modal>
      <Modal title="Settings and privacy" open={dialog === "settings"} onClose={close}>
        <div className={s.pop}>
          <label>
            <input
              type="checkbox"
              checked={local}
              disabled={busy}
              onChange={(e) => {
                privacy(e.target.checked);
                if (engine === "claude") change("catalog");
              }}
            />{" "}
            Local only · block remote AI
          </label>
          <p>
            Only Claude sends your current question and public evidence to an external AI
            provider. Earlier messages stay in this tab. Avoid sensitive data.
          </p>
          <fieldset>
            <legend>Answer engine</legend>
            {(["catalog", "ollama", "claude"] as const).map((mode) => (
              <label key={mode}>
                <input
                  type="radio"
                  name="engine"
                  checked={mode === engine}
                  disabled={
                    busy ||
                    (mode !== "catalog" && !info?.[mode]) ||
                    (mode === "claude" && local)
                  }
                  onChange={() => change(mode)}
                />
                {labels[mode]}
                <small>
                  {!info
                    ? statusFailed
                      ? "Status unavailable"
                      : "Checking…"
                    : !info[mode]
                      ? "Unavailable"
                      : mode === "claude" && local
                        ? "Blocked"
                        : mode === "claude"
                          ? "Configured"
                          : "Available"}
                </small>
              </label>
            ))}
          </fieldset>
          {info && (
            <small>
              {info.limits[engine]} requests per UTC day for this engine. Local counters reset
              on server restart.
            </small>
          )}
          <button onClick={() => refresh((n) => n + 1)}>Refresh provider status</button>
          <label>
            <input
              type="checkbox"
              checked={retain}
              onChange={(e) => {
                remember(e.target.checked);
                if (!e.target.checked) history([]);
              }}
            />
            Keep recent sessions in tab memory
          </label>
          <small>
            Up to 8 sessions and 20 exchanges each. Leaving the workspace or reloading clears
            conversation history.
          </small>
          <button onClick={close}>Done</button>
        </div>
      </Modal>
    </div>
  );
}
