import Link from "next/link";
import { CopyButton } from "@/components/ui/CopyButton";
import { labels, type Reply, type Engine, type Source } from "@/shared/chat";
import { sizeText } from "@/shared/explorer";
import { stamp } from "@/components/catalog/Records";
import s from "@/app/workspace/Workspace.module.css";

export type Turn = {
  question: string;
  keys: string[];
  engine: Engine;
  reply?: Reply;
  partial?: string;
  error?: string;
};
export function Sprig({ moving = false }: { moving?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      className={s.sprig}
      data-moving={moving}
      width="26"
      height="26"
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
    >
      <path d="M14 29Q19 19 14 12M15 19Q21 15 24 10" />
      <path d="M15 15Q3 15 4 3Q16 5 15 15Z" fill="var(--sage)" />
      <path d="M18 16Q18 6 30 6Q29 17 18 16Z" fill="var(--energy)" />
      <path d="M14 14L9 9M19 15L25 10" />
    </svg>
  );
}
function resultFields(row: Source) {
  return {
    Publisher: row.publisher,
    Revision: row.revision,
    Architecture: row.architecture,
    Parameters: row.parameters ? BigInt(row.parameters).toLocaleString("en-US") : null,
    License: row.license,
    "Listed size": sizeText(row.bytes),
    Files: row.files,
    Verification: row.status,
  };
}
function Panels({ reply, inspect }: { reply: Reply; inspect: (key: string) => void }) {
  const panel = reply.panel;
  if (!panel) return null;
  const rows = panel.ids.map((id) => reply.sources.find((r) => r.key === id)!);
  if (panel.kind === "verification")
    return (
      <div className={s.verify}>
        <span>File → SHA-256 → Reference</span>
        <Link href="/verify">Check a file locally ↗</Link>
      </div>
    );
  if (panel.kind === "files")
    return (
      <div className={s.sources}>
        {panel.files.map((f) => (
          <div key={f.path}>
            <b>{f.path}</b> · {sizeText(f.bytes)} · {f.status}
            <code>{f.sha256}</code>
          </div>
        ))}
      </div>
    );
  if (panel.kind === "comparison")
    return (
      <div className={s.comparison}>
        <table>
          <caption className="sr-only">Compare selected revisions</caption>
          <thead>
            <tr>
              <th>Field</th>
              {rows.map((row) => (
                <th key={row.key}>
                  <button onClick={() => inspect(row.key)}>{row.name}</button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Object.keys(resultFields(rows[0])).map((label) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                {rows.map((r) => {
                  const fields = resultFields(r);
                  return (
                    <td key={r.key}>{fields[label as keyof typeof fields] ?? "Unknown"}</td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  return (
    <div className={s.results}>
      {rows.map((row) => (
        <button key={row.key} onClick={() => inspect(row.key)}>
          <strong>{row.name}</strong>
          <span>
            {row.publisher} · {row.architecture ?? "Unknown"} · {sizeText(row.bytes)}
          </span>
          <span>
            {row.license ?? "Unknown license"} · {row.revision.slice(0, 10)} · {row.status}
          </span>
          <b>Inspect ↗</b>
        </button>
      ))}
    </div>
  );
}
export default function Results({
  turn,
  inspect,
  retry,
  askOllama,
  busy,
}: {
  turn: Turn;
  inspect: (key: string) => void;
  retry: () => void;
  askOllama?: () => void;
  busy: boolean;
}) {
  const r = turn.reply,
    waiting = !r && !turn.error;
  return (
    <article className={s.turn}>
      <p className={s.question}>{turn.question}</p>
      <div className={s.byline}>
        <Sprig moving={waiting} />
        <b>{r?.provider ?? labels[turn.engine]}</b>
        {waiting && <span role="status">Working…</span>}
        {r && <time dateTime={r.at}>{stamp(r.at)}</time>}
      </div>
      {turn.error ? (
        <p role="status">{turn.error}</p>
      ) : r ? (
        <>
          {r.fallback && <p className={s.notice}>{r.fallback}</p>}
          <p className={s.answer}>{r.answer}</p>
          {r.engine !== "catalog" && (
            <small>
              {r.sources.length
                ? "AI interpretation · Check claims against the evidence."
                : "AI interpretation · No model evidence cited"}
            </small>
          )}
          <Panels reply={r} inspect={inspect} />
          {r.sources.length > 0 && (
            <div className={s.citations}>
              {r.sources.map((x, i) => (
                <a key={x.key} href={x.source} referrerPolicy="no-referrer">
                  [{i + 1}] {x.publisher}/{x.name} · {x.revision.slice(0, 8)} ↗
                </a>
              ))}
            </div>
          )}
        </>
      ) : (
        <p className={s.answer}>{turn.partial}</p>
      )}
      {!waiting && (
        <div className={s.inline}>
          {r && <CopyButton label="Copy answer" value={r.answer} />}
          {askOllama && (
            <button disabled={busy} onClick={askOllama}>
              Ask Ollama
            </button>
          )}
          <button disabled={busy} onClick={retry}>
            Retry
          </button>
        </div>
      )}
    </article>
  );
}
