"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCatalog, updateQuery } from "@/hooks/useCatalog";
import { type Detail, sizeText } from "@/shared/explorer";
import { CopyButton } from "@/components/ui/CopyButton";
import { ErrorState } from "@/components/ui/Feedback";
import { Loading } from "./Frame";
import {
  Ask,
  Badge,
  ComparePick,
  Comparison,
  Facts,
  Identity,
  Pager,
  Registry,
  Source,
  stamp,
  selected,
} from "./Records";
import s from "./Catalog.module.css";
export default function Release({ id }: { id: string }) {
  const params = useSearchParams();
  const search = new URLSearchParams({ limit: "20" });
  for (const k of ["source", "version", "cursor", "history"]) {
    const v = params.get(k);
    if (v) search.set(k, v);
  }
  const { message, retry, retryable, value } = useCatalog<Detail>(
    "/api/models/" + id + "?" + search,
  );
  const choices = selected(params);
  const home = (
    <Link
      className={s.link}
      href={"/library" + (choices.length ? "?compare=" + choices.join(",") : "")}
    >
      ← Model library
    </Link>
  );
  if (message)
    return (
      <>
        {home}
        <ErrorState message={message} retry={retryable ? retry : undefined} />
      </>
    );
  if (!value) return <Loading />;
  const { data: item, source } = value;
  return (
    <div className={s.stack}>
      {home}
      <Comparison />
      <div className={s.duo}>
        <div className={s.sheet}>
          <div className={s.row}>
            <span className="technical">
              {source === "index" ? "Database index" : "Publisher snapshot"}
            </span>
            <Badge status={item.status} />
          </div>
          <h2>{item.name}</h2>
          <Identity item={item} />
          <Facts item={item} />
          <div className={s.row}>
            <Source item={item} />
            <ComparePick item={item} source={source} />
            <Ask items={[item]} />
          </div>
          <small>Ask Dimin opens a workspace draft with this revision.</small>
        </div>
        <div className={s.stack}>
          <h2>Revision history</h2>
          <small>
            {source === "index"
              ? "Current means most recently indexed. Publication dates appear when documented."
              : "One pinned observation. The upstream default may have changed."}
          </small>
          {item.history.map((h, i) => (
            <button
              key={h.version}
              className={s.history}
              aria-pressed={item.version === h.version}
              onClick={() => updateQuery({ version: h.version, cursor: "" })}
            >
              <code>{h.revision}</code>
              <span>
                {source === "publisher"
                  ? "Snapshot"
                  : (!i && !Number(params.get("history")) ? "Current · " : "") +
                    "Indexed " +
                    stamp(h.indexed)}
                {h.published ? " · Published " + stamp(h.published) : ""}
              </span>
            </button>
          ))}
          <Pager field="history" step={50} total={item.versions} />
          <h3>Documented lineage</h3>
          {item.parent ? (
            <code>Parent · {item.parent}</code>
          ) : (
            <p>No documented parent for this revision.</p>
          )}
          {item.evidence && (
            <a className={s.link} href={item.evidence}>
              Lineage evidence ↗
            </a>
          )}
          <Registry item={item} source={source} />
        </div>
      </div>
      <h2>Files · {item.files}</h2>
      {!item.files && <p>No file references available.</p>}
      {item.artifacts.map((a) => {
        const link = new URLSearchParams({
          model: item.id,
          source,
          version: item.version,
          artifact: a.id,
          cursor: search.get("cursor") || "0",
        });
        return (
          <article className={s.file} key={a.id}>
            <div className={s.row}>
              <h3>{a.path}</h3>
              <Badge status={a.status} />
            </div>
            <p>
              {sizeText(a.bytes)} · {a.bytes} bytes · {a.origin} SHA-256
            </p>
            <div className={s.identity}>
              <code>{a.sha256}</code>
              <CopyButton value={a.sha256} label="Copy file digest" />
            </div>
            <div className={s.inline}>
              <a className={s.link} href={item.source}>
                File source ↗
              </a>
              {a.reference && (
                <a className={s.link} href={a.reference}>
                  Check evidence · {stamp(a.checked)} ↗
                </a>
              )}
              <Link className={s.primary} href={"/verify?" + link}>
                Verify file
              </Link>
            </div>
          </article>
        );
      })}
      <Pager total={item.files} step={20} />
      <h3>Manifest {item.format ? "v" + item.format : ""}</h3>
      {item.manifest ? (
        <>
          <div className={s.identity}>
            <code>{item.manifest}</code>
            <CopyButton value={item.manifest} label="Copy manifest digest" />
          </div>
          <small>
            {source === "publisher"
              ? "Calculated by DIMIN from the selected publisher file."
              : "Catalog manifest for this revision."}
          </small>
        </>
      ) : (
        <p>Unknown</p>
      )}
    </div>
  );
}
