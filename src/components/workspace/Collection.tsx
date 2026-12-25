"use client";
import Link from "next/link";
import { useState } from "react";
import { useCatalog } from "@/hooks/useCatalog";
import {
  type Listing,
  type Detail,
  type Summary,
  modelPath,
  sizeText,
} from "@/shared/explorer";
import { token } from "@/shared/chat";
import { Observation, Badge, Source, Identity } from "@/components/catalog/Records";
import { Skeleton, ErrorState } from "@/components/ui/Feedback";
import { Tabs } from "@/components/ui/Disclosure";
import { CopyButton } from "@/components/ui/CopyButton";
import s from "@/app/workspace/Workspace.module.css";
export type PickProps = { keys: string[]; choose: (id: string) => void };
export function useDetail(key: string | undefined) {
  const [source, id, version] = key?.split(".") ?? [];
  return useCatalog<Detail>(
    key ? "/api/models/" + id + "?source=" + source + "&version=" + version + "&limit=8" : "",
  );
}
export function Picker({ keys, choose }: { keys: string[]; choose: (id: string) => void }) {
  const [query, set] = useState(""),
    [page, move] = useState(0),
    [text, write] = useState("");
  const { value, message, retry } = useCatalog<Listing>(
    "/api/monitor?source=auto&limit=8&cursor=" +
      page +
      (query ? "&q=" + encodeURIComponent(query) : ""),
  );
  return (
    <div className={s.pop}>
      <form
        className={s.search}
        onSubmit={(e) => {
          e.preventDefault();
          move(0);
          set(text.trim());
        }}
      >
        <input
          aria-label="Search releases"
          maxLength={200}
          type="search"
          value={text}
          placeholder="Model, publisher or revision"
          onChange={(e) => write(e.target.value)}
        />
        <button>Search</button>
      </form>
      <p>Choose up to two revisions · {keys.length}/2</p>
      {message ? (
        <ErrorState message={message} retry={retry} />
      ) : value ? (
        <>
          <small>
            {value.source === "publisher" ? "Publisher snapshots" : "Database index"} ·{" "}
            {value.data.total} {value.data.total === 1 ? "result" : "results"}
          </small>
          {!value.data.items.length && <p>No matching releases.</p>}
          <div className={s.results}>
            {value.data.items.map((row) => (
              <button
                key={token(row)}
                disabled={!keys.includes(token(row)) && keys.length === 2}
                onClick={() => choose(token(row))}
              >
                <strong>{row.name}</strong>
                <span>
                  {row.publisher} · {row.revision.slice(0, 12)}
                </span>
                <b>{keys.includes(token(row)) ? "Remove" : "Select"}</b>
              </button>
            ))}
          </div>
          <div className={s.inline}>
            {page > 0 && <button onClick={() => move(page - 8)}>Previous</button>}
            {page + 8 < value.data.total && (
              <button onClick={() => move(page + 8)}>Next</button>
            )}
          </div>
        </>
      ) : (
        <Skeleton />
      )}
      <Link href="/library">Open full library ↗</Link>
    </div>
  );
}
function FileList({ row }: { row: Detail }) {
  return (
    <div className={s.sources}>
      {row.artifacts.length ? (
        row.artifacts.map((f) => (
          <div key={f.id}>
            <b>{f.path}</b>
            <p>
              {sizeText(f.bytes)} · {f.status}
            </p>
            <small>{f.origin} SHA-256</small>
            <code>{f.sha256}</code>
            <CopyButton label="Copy file digest" value={f.sha256} />
            <Link
              href={
                "/verify?" +
                new URLSearchParams({
                  model: row.id,
                  version: row.version,
                  source: row.indexed ? "index" : "publisher",
                  artifact: f.id,
                })
              }
            >
              Verify file ↗
            </Link>
          </div>
        ))
      ) : (
        <p>No files listed.</p>
      )}
      {row.files > row.artifacts.length && (
        <small>
          Showing the first {row.artifacts.length} of {row.files} files.
        </small>
      )}
    </div>
  );
}
export function Inspector({
  keys,
  choose,
  focus,
  setFocus,
  record,
  suggestions,
}: {
  focus: string;
  setFocus: (k: string) => void;
  record: ReturnType<typeof useDetail>;
  suggestions: Summary[];
} & PickProps) {
  const item = record.value?.data;
  return (
    <div className={s.inside}>
      <div className={s.line}>
        <h2>Evidence</h2>
        <span className="technical">{keys.length} / 2</span>
      </div>
      {!focus ? (
        <>
          <p>Select a model to inspect its sources, files and verification status.</p>
          <h3>Publisher snapshots</h3>
          <div className={s.suggestions}>
            {suggestions.map((r) => (
              <button key={r.id} onClick={() => choose(token(r))}>
                <span>
                  <b>{r.name}</b>
                  <small>
                    {r.publisher} · {sizeText(r.bytes)}
                  </small>
                </span>
                <span>+</span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className={s.inline}>
            {keys.map((k, i) => (
              <button key={k} aria-pressed={k === focus} onClick={() => setFocus(k)}>
                Model {i + 1}
              </button>
            ))}
          </div>
          {record.message ? (
            <ErrorState message={record.message} retry={record.retry} />
          ) : !item ? (
            <Skeleton />
          ) : (
            <>
              <div>
                <h2>{item.name}</h2>
                <Identity item={item} />
                <Badge status={item.status} />
              </div>
              <Tabs
                label="Evidence details"
                items={[
                  {
                    id: "details",
                    label: "Metadata",
                    content: (
                      <dl className={s.fields}>
                        {Object.entries({
                          Publisher: item.publisher,
                          Architecture: item.architecture,
                          Parameters: item.parameters
                            ? BigInt(item.parameters).toLocaleString("en-US")
                            : null,
                          License: item.license,
                          Revision: item.revision,
                          "Source observed": <Observation item={item} />,
                        }).map(([k, v]) => (
                          <div key={k}>
                            <dt>{k}</dt>
                            <dd>{v ?? "Unknown"}</dd>
                          </div>
                        ))}
                      </dl>
                    ),
                  },
                  {
                    id: "files",
                    label: "Files · " + item.files,
                    content: <FileList row={item} />,
                  },
                ]}
              />
              <small>
                {item.indexed ? "Database index" : "Publisher snapshot · selected file only"}
              </small>
              <Source item={item} />
              {item.evidence && <a href={item.evidence}>Lineage evidence ↗</a>}
              <Link href={modelPath(item, item.indexed ? "index" : "publisher")}>
                Full release details ↗
              </Link>
            </>
          )}
        </>
      )}
    </div>
  );
}
