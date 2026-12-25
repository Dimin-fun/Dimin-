"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import TreeViewport from "@/components/tree/TreeViewport";
import Icon from "@/components/ui/Icon";
import { ErrorState } from "@/components/ui/Feedback";
import {
  coverage,
  modelPath,
  sizeText,
  type Listing,
  type Summary,
  type RecordSource,
  type Stats,
} from "@/shared/explorer";
import { updateQuery, useCatalog } from "@/hooks/useCatalog";
import {
  Badge,
  Comparison,
  ComparePick,
  Facts,
  Identity,
  Pager,
  Source,
  selected,
  stamp,
} from "./Records";
import { Loading } from "./Frame";
import s from "./Catalog.module.css";

const labels = {
  publisher: "Publisher",
  family: "Model family",
  license: "License",
  revision: "Revision",
  minBytes: "Min file bytes",
  maxBytes: "Max file bytes",
};
const keys = ["q", ...Object.keys(labels), "status"];
function reset() {
  updateQuery(Object.fromEntries([...keys, "cursor", "pick", "sort"].map((k) => [k, ""])));
}
function Filters({ monitor, view }: { monitor: boolean; view: string }) {
  const params = useSearchParams();
  const count = keys.slice(1).filter((k) => params.has(k)).length;
  const [open, show] = useState(false);
  return (
    <>
      <form
        className={s.tools}
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          const fields = new FormData(e.currentTarget);
          updateQuery({
            ...Object.fromEntries(keys.map((k) => [k, String(fields.get(k) ?? "").trim()])),
            cursor: "",
            pick: "",
          });
          show(false);
        }}
      >
        <div className={s.search}>
          <Icon name="search" />
          <input
            key={params.get("q")}
            name="q"
            type="search"
            aria-label="Search models"
            placeholder="Model or revision"
            maxLength={256}
            defaultValue={params.get("q") || ""}
          />
          <button aria-label="Search" type="submit">
            <Icon name="arrow" />
          </button>
        </div>
        <button
          type="button"
          className={s.control}
          aria-expanded={open}
          aria-controls="filters"
          onClick={() => show(!open)}
        >
          Filters{count ? " · " + count : ""}
          <Icon name="down" size={15} />
        </button>
        {!monitor && (
          <select
            aria-label="Sort models"
            className={s.control}
            value={params.get("sort") || "recent"}
            onChange={(e) => updateQuery({ sort: e.target.value, cursor: "" })}
          >
            <option value="recent">Most recent</option>
            <option value="name">Name A–Z</option>
            <option value="publisher">Publisher</option>
            <option value="largest">Largest first</option>
            <option value="smallest">Smallest first</option>
          </select>
        )}
        <div className={s.switcher} role="group" aria-label="View">
          {(monitor ? ["tree", "timeline", "table"] : ["grid", "table"]).map((v) => (
            <button
              type="button"
              key={v}
              aria-pressed={view === v}
              onClick={() => updateQuery({ view: v })}
            >
              {v}
            </button>
          ))}
        </div>
        <div
          id="filters"
          key={keys.map((k) => params.get(k)).join("|")}
          hidden={!open}
          className={s.filters}
        >
          {Object.entries(labels).map(([name, label]) => (
            <label key={name}>
              {label}
              <input
                name={name}
                defaultValue={params.get(name) || ""}
                maxLength={name.endsWith("Bytes") ? 19 : 256}
                inputMode={name.endsWith("Bytes") ? "numeric" : "text"}
                pattern={name.endsWith("Bytes") ? "0|[1-9][0-9]*" : undefined}
              />
            </label>
          ))}
          <label>
            Verification status
            <select name="status" defaultValue={params.get("status") || ""}>
              <option value="">All outcomes</option>
              {["Verified", "Pending", "Mismatch", "Unknown"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <button className={s.primary} type="submit">
            Apply filters
          </button>
        </div>
      </form>
      {Boolean(count || params.get("q")) && (
        <div className={s.inline}>
          <small>
            {keys
              .filter((k) => params.has(k))
              .map((k) => k + " · " + params.get(k))
              .join(" / ")}
          </small>
          <button className={s.link} onClick={reset}>
            Clear filters
          </button>
        </div>
      )}
    </>
  );
}
function Metrics({ stats }: { stats: Stats | null }) {
  return (
    <dl className={s.metrics}>
      {Object.entries({
        "Indexed models": stats?.models,
        "Available revisions": stats?.revisions,
        Artifacts: stats?.files,
        "Verification coverage": stats && coverage(stats.matched, stats.files),
        "Last synchronization": stats?.lastIndex
          ? stamp(stats.lastIndex)
          : stats
            ? "Unknown"
            : null,
      }).map(([key, v]) => (
        <div key={key}>
          <dt>{key}</dt>
          <dd data-unavailable={v == null}>{v ?? "Unavailable"}</dd>
          {key === "Verification coverage" && stats && (
            <small>
              {stats.matched} matched · {stats.pending} pending
            </small>
          )}
          {key === "Last synchronization" && stats && <small>Latest index write</small>}
        </div>
      ))}
    </dl>
  );
}
export default function Explorer({ monitor = false }: { monitor?: boolean }) {
  const params = useSearchParams();
  const choices = selected(params);
  const view =
    params.get("view") === "table"
      ? "table"
      : monitor
        ? params.get("view") === "timeline"
          ? "timeline"
          : "tree"
        : "grid";
  const requestedSize = Number(params.get("limit"));
  const step = monitor ? 4 : [2, 8, 20, 50].includes(requestedSize) ? requestedSize : 8;
  const search = new URLSearchParams({
    source: params.get("source") === "publisher" ? "publisher" : "auto",
    limit: String(step),
  });
  for (const key of [...keys, "cursor", ...(monitor ? [] : ["sort"])]) {
    const input = params.get(key);
    if (input) search.set(key, input);
  }
  const { value, busy, retry, message, retryable } = useCatalog<Listing>(
    (monitor ? "/api/monitor?" : "/api/models?") + search,
    monitor,
  );
  const data = value?.data;
  const source = value?.source ?? "index";
  const items = data?.items ?? [];
  const current = items.find((item) => item.version === params.get("pick")) ?? items[0];
  const choose = (item: Summary) => updateQuery({ pick: item.version });
  const href = (item: Summary) =>
    modelPath(item, source) + (choices.length ? "&compare=" + choices.join(",") : "");
  const isSnapshot = source === "publisher";
  return (
    <>
      {monitor &&
        (data ? (
          <Metrics stats={data.stats} />
        ) : message ? (
          <Metrics stats={null} />
        ) : (
          <Loading />
        ))}
      <Filters monitor={monitor} view={view} />
      {message ? (
        <div>
          <ErrorState message={message} retry={retryable ? retry : undefined} />
          <button className={s.link} onClick={reset}>
            Reset filters
          </button>{" "}
          {retryable && search.get("source") !== "publisher" ? (
            <button
              className={s.link}
              onClick={() => updateQuery({ source: "publisher", cursor: "" })}
            >
              Publisher snapshots
            </button>
          ) : null}
        </div>
      ) : !data ? (
        <Loading />
      ) : (
        <>
          <div className={s.row}>
            <div className={s.caption}>
              <b>
                {isSnapshot ? "Publisher snapshots" : "Database index"} · {data.total}
              </b>
              <span>
                {isSnapshot
                  ? (data.stats
                      ? "Index empty"
                      : params.get("source") === "publisher"
                        ? "Index excluded"
                        : "Index unavailable") + " · One published file per snapshot"
                  : monitor
                    ? "Revisions by index date"
                    : "Latest matching revision per model"}
                {value?.freshness === "stale" ? " · Stale source data" : ""}
              </span>
            </div>
            {params.get("source") === "publisher" && (
              <button
                className={s.link}
                onClick={() => updateQuery({ source: "", cursor: "", pick: "" })}
              >
                Check index
              </button>
            )}
            <button disabled={busy} className={s.link} onClick={retry}>
              {busy ? "Refreshing…" : "Refresh"}
            </button>
          </div>
          {!monitor && <Comparison />}
          {!current ? (
            <div className={s.blank}>
              <h2>No matching releases</h2>
              <p>Try another publisher, revision or file size.</p>
              <button className={s.link} onClick={reset}>
                Reset search
              </button>
            </div>
          ) : (
            <>
              {view === "grid" && (
                <div className={s.cards}>
                  {items.map((item) => (
                    <article key={item.version}>
                      <div className={s.row}>
                        <span className="technical">{item.publisher}</span>
                        <Badge status={item.status} />
                      </div>
                      <h2>
                        <Link href={href(item)}>
                          {item.name} <Icon name="diagonal" />
                        </Link>
                      </h2>
                      <Identity item={item} />
                      <p>
                        {item.architecture ?? "Unknown architecture"} · {sizeText(item.bytes)} ·{" "}
                        {item.license ?? "Unknown license"}
                      </p>
                      <code>Rev. {item.revision.slice(0, 12)}</code>
                      <div className={s.row}>
                        <Source item={item} />
                        <ComparePick item={item} source={source} />
                      </div>
                    </article>
                  ))}
                </div>
              )}
              {view === "table" && (
                <div className={s.scroll} role="region" aria-label="Model results">
                  <table>
                    <thead>
                      <tr>
                        {[
                          "Model",
                          "Revision",
                          "License",
                          "Size",
                          "Verification",
                          monitor ? "Selection" : "Compare",
                        ].map((k) => (
                          <th key={k}>{k}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((item) => (
                        <tr key={item.version} data-selected={monitor && current === item}>
                          <td>
                            <Link className={s.link} href={href(item)}>
                              {item.name}
                            </Link>
                            <Identity item={item} />
                          </td>
                          <td>
                            <code>{item.revision.slice(0, 12)}</code>
                          </td>
                          <td>{item.license ?? "Unknown"}</td>
                          <td>{sizeText(item.bytes)}</td>
                          <td>
                            <Badge status={item.status} />
                          </td>
                          <td>
                            {monitor ? (
                              <button
                                className={s.link}
                                onClick={() => choose(item)}
                                aria-pressed={current === item}
                              >
                                {current === item ? "Selected" : "Inspect"}
                              </button>
                            ) : (
                              <ComparePick item={item} source={source} />
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {monitor && (
                <Monitor
                  items={items}
                  current={current}
                  choose={choose}
                  source={source}
                  view={view}
                />
              )}
            </>
          )}
          {monitor ? (
            <Pager step={step} total={data.total} />
          ) : (
            <div className={s.row}>
              <label className={s.inline}>
                Models per page
                <select
                  className={s.control}
                  value={step}
                  onChange={(e) => updateQuery({ limit: e.target.value, cursor: "" })}
                >
                  {[2, 8, 20, 50].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
              <Pager step={step} total={data.total} />
            </div>
          )}
          {monitor && (
            <p className={s.note}>
              Coverage counts distinct matched files among listed artifacts. Pending means a
              publisher digest awaits its first recorded file check. The index refreshes every
              30 seconds while visible.
            </p>
          )}
        </>
      )}
    </>
  );
}
function Monitor({
  items,
  current,
  choose,
  source,
  view,
}: {
  items: Summary[];
  current: Summary;
  choose: (item: Summary) => void;
  source: RecordSource;
  view: string;
}) {
  return (
    <div className={s.monitor} data-view={view}>
      {view !== "table" && (
        <div className={s.events}>
          <h2>{source === "publisher" ? "Source observations" : "Recent activity"}</h2>
          <ol>
            {items.map((item, i) => (
              <li key={item.version}>
                <button aria-pressed={current === item} onClick={() => choose(item)}>
                  <span>{i + 1}</span>
                  <div>
                    <small>{stamp(item.indexed ?? item.observed)}</small>
                    <strong>{item.name}</strong>
                    <code>{item.revision.slice(0, 12)}</code>
                  </div>
                </button>
              </li>
            ))}
          </ol>
        </div>
      )}
      {view === "tree" && (
        <div className={s.plot}>
          <div className={s.tree}>
            <TreeViewport
              nodes={items.map((x) => x.publisher + "/" + x.name + " @ " + x.revision)}
              active={items.indexOf(current)}
              onPick={(i) => choose(items[i])}
            />
          </div>
        </div>
      )}
      <aside aria-live="polite">
        <div className={s.row}>
          <small className="technical">Release 0{items.indexOf(current) + 1}</small>
          <Badge status={current.status} />
        </div>
        <h2>{current.name}</h2>
        <Identity item={current} />
        <Facts item={current} />
        <div className={s.row}>
          <Source item={current} />
          <Link className={s.primary} href={modelPath(current, source)}>
            Details <Icon name="arrow" size={16} />
          </Link>
        </div>
      </aside>
    </div>
  );
}
