"use client";
import { useEffect, useRef, useState } from "react";
import { registryLabels, type RegistryResult } from "@/shared/registry/result";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CopyButton } from "@/components/ui/CopyButton";
import Icon from "@/components/ui/Icon";
import { token } from "@/shared/chat";
import { useDraft } from "@/state/draft";
import {
  coverage,
  freshness,
  identifierOf,
  sizeText,
  modelPath,
  type Summary,
  type Detail,
  type RecordSource,
} from "@/shared/explorer";
import { updateQuery, useCatalog } from "@/hooks/useCatalog";
import { ErrorState } from "@/components/ui/Feedback";
import { Loading } from "./Frame";
import s from "./Catalog.module.css";

export function stamp(value: string | null) {
  return value
    ? new Date(value).toISOString().slice(0, 19).replace("T", " ") + " UTC"
    : "Unknown";
}
export function Observation({ item }: { item: Summary }) {
  return (
    <span>
      {stamp(item.observed)}
      {freshness(item.observed) === "stale" && " · Stale"}
    </span>
  );
}
export function Badge({ status }: { status: string }) {
  return (
    <span className={s.badge} data-state={status}>
      {status}
    </span>
  );
}
export function Identity({ item }: { item: Summary }) {
  return (
    <div className={s.identity}>
      <code>{identifierOf(item)}</code>
      <CopyButton label={"Copy model identifier for " + item.name} value={identifierOf(item)} />
    </div>
  );
}
export function Source({ item }: { item: Summary }) {
  return (
    <a className={s.link} href={item.source} referrerPolicy="no-referrer">
      Publisher source <Icon name="diagonal" size={16} />
    </a>
  );
}
export function Facts({ item }: { item: Summary }) {
  return (
    <dl className={s.facts}>
      {Object.entries({
        Publisher: item.publisher,
        ...(item.indexed ? { "Catalog ID": item.id } : {}),
        Family: item.family,
        Architecture: item.architecture,
        Parameters: item.parameters ? BigInt(item.parameters).toLocaleString("en-US") : null,
        License: item.license,
        Revision: item.revision,
        "File total": sizeText(item.bytes) + " · " + item.files + " listed",
        Coverage:
          item.indexed && item.files
            ? coverage(item.matched, item.files) + " · " + item.matched + " of " + item.files
            : "Unknown",
        Observed: <Observation item={item} />,
      }).map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v ?? "Unknown"}</dd>
        </div>
      ))}
    </dl>
  );
}
export function Ask({ items }: { items: Summary[] }) {
  const set = useDraft((d) => d.setQuestion);
  return (
    <Link
      className={s.primary}
      href={"/workspace?models=" + items.map(token).join(",")}
      onClick={() =>
        set(
          (items.length === 2 ? "Compare " : "What evidence is available for ") +
            items.map((x) => identifierOf(x) + " @ " + x.revision).join(" and ") +
            "?",
        )
      }
    >
      Ask Dimin <Icon name="arrow" size={16} />
    </Link>
  );
}
export function Pager({
  total,
  step,
  field = "cursor",
}: {
  total: number;
  step: number;
  field?: string;
}) {
  const p = useSearchParams(),
    start = Number(p.get(field) || 0);
  if (total <= step && !start) return null;
  const move = (by: number) => updateQuery({ [field]: String(Math.max(0, start + by)) });
  return (
    <div className={s.pager}>
      <button disabled={!start} onClick={() => move(-step)}>
        Previous
      </button>
      <span>
        {start >= total
          ? "Outside results"
          : start + 1 + "–" + Math.min(start + step, total) + " of " + total}
      </span>
      <button disabled={start + step >= total} onClick={() => move(step)}>
        Next
      </button>
    </div>
  );
}
export function Registry({ item, source }: { item: Detail; source: RecordSource }) {
  return (
    <RegistryLookup
      key={[source, item.id, item.version, item.manifest].join("/")}
      item={item}
      source={source}
    />
  );
}
function RegistryLookup({ item, source }: { item: Detail; source: RecordSource }) {
  const a = item.anchor;
  const [result, setResult] = useState<RegistryResult>();
  const [busy, setBusy] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  async function check() {
    const current = new AbortController();
    controller.current = current;
    setBusy(true);
    setResult(undefined);
    try {
      const params = new URLSearchParams({ source, version: item.version });
      const response = await fetch(
        "/api/registry/" + encodeURIComponent(item.id) + "?" + params,
        {
          signal: AbortSignal.any([current.signal, AbortSignal.timeout(9000)]),
          cache: "no-store",
        },
      );
      const next: RegistryResult = await response.json();
      if (!Object.hasOwn(registryLabels, next.status)) throw new Error("Unknown response");
      if (!current.signal.aborted)
        setResult(
          next.evidence && next.evidence.manifestSha256 !== item.manifest
            ? { status: "missing_manifest" }
            : next,
        );
    } catch {
      if (!current.signal.aborted) setResult({ status: "unavailable" });
    } finally {
      if (!current.signal.aborted) setBusy(false);
    }
  }
  const evidence = result?.evidence;
  return (
    <div className={s.stack}>
      <h3>Registry record</h3>
      <p>
        Compare the catalog manifest with a publisher’s public commitment. A match cannot
        establish model quality, ownership or safety.
      </p>
      {a ? (
        <>
          <small>Saved catalog observation</small>
          <Badge
            status={
              a.state === "pending"
                ? "Pending"
                : a.state === "confirmed"
                  ? "Confirmed record"
                  : "Orphaned"
            }
          />
          <p>
            Network {a.network} · Block {a.block} · {stamp(a.at)}
          </p>
          <code>
            Contract {a.contract}
            <br />
            Expected publisher {a.publisher}
            <br />
            Transaction {a.transaction}
          </code>
        </>
      ) : null}
      {item.manifest && item.format === 1 ? (
        <div className={s.stack}>
          <small>
            Only the public release is used. Local files and their fingerprints stay in your
            browser.
          </small>
          <button className={s.control} type="button" onClick={check} disabled={busy}>
            {busy ? "Checking registry…" : result ? "Check again" : "Check registry"}
          </button>
          <div role="status" className={s.stack}>
            {result && <strong>{registryLabels[result.status]}</strong>}
            {result?.status === "disabled" && (
              <small>Local file checks remain available.</small>
            )}
            {evidence && (
              <>
                <small>
                  Network {evidence.chainId} · Block {evidence.block} ·{" "}
                  {stamp(result?.checkedAt ?? null)}
                </small>
                {evidence.record && (
                  <p>
                    Registered at block {evidence.record.registeredAtBlock} ·{" "}
                    {evidence.record.confirmations} confirmations ({evidence.required} required)
                  </p>
                )}
                <code style={{ overflowWrap: "anywhere" }}>
                  Publisher {evidence.publisher}
                  <br />
                  Contract {evidence.contract}
                  <br />
                  Release {evidence.releaseId}
                  <br />
                  Block hash {evidence.blockHash}
                  <br />
                  Manifest SHA-256 {evidence.manifestSha256}
                  {evidence.record && (
                    <>
                      <br />
                      Commitment {evidence.record.manifestSha256}
                    </>
                  )}
                </code>
              </>
            )}
          </div>
        </div>
      ) : (
        <small>Canonical manifest unavailable for this release.</small>
      )}
    </div>
  );
}
export function selected(search: ReturnType<typeof useSearchParams>) {
  return [
    ...new Set(
      (search.get("compare") || "")
        .split(",")
        .filter((x) => /^(index|publisher)\.[a-z0-9-]{1,160}\.[a-f0-9-]{36,40}$/.test(x)),
    ),
  ].slice(0, 2);
}
export function ComparePick({ item, source }: { item: Summary; source: RecordSource }) {
  const choices = selected(useSearchParams());
  const token = [source, item.id, item.version].join(".");
  const checked = choices.includes(token);
  return (
    <label className={s.pick}>
      <input
        type="checkbox"
        checked={checked}
        disabled={!checked && choices.length === 2}
        aria-label={"Compare " + item.name + " " + item.revision}
        onChange={() =>
          updateQuery({
            compare: (checked ? choices.filter((x) => x !== token) : [...choices, token]).join(
              ",",
            ),
          })
        }
      />
      Compare
    </label>
  );
}
function detailUrl(token: string) {
  const [source, id, version] = token.split(".");
  return token
    ? "/api/models/" + id + "?source=" + source + "&version=" + version + "&limit=1"
    : "";
}
export function Comparison() {
  const choices = selected(useSearchParams());
  const [left = "", right = ""] = choices;
  const a = useCatalog<Detail>(detailUrl(left)),
    b = useCatalog<Detail>(detailUrl(right));
  if (!left) return null;
  const items = [a.value, b.value].flatMap((x) => (x ? [x.data] : []));
  return (
    <section className={s.compare} aria-label="Comparison">
      <div className={s.row}>
        <h2>Compare revisions · {choices.length}/2</h2>
        <button className={s.link} onClick={() => updateQuery({ compare: "" })}>
          Clear selection
        </button>
      </div>
      {!right && (
        <p>
          Select one more revision.{" "}
          <Link className={s.link} href={"/library?compare=" + left}>
            Browse models
          </Link>
        </p>
      )}
      <div className={s.duo}>
        {[a, b].slice(0, choices.length).map((result, i) => {
          const item = result.value?.data;
          return (
            <div key={choices[i]}>
              {result.message ? (
                <ErrorState
                  message={result.message}
                  retry={result.retryable ? result.retry : undefined}
                />
              ) : item && result.value ? (
                <>
                  <Link
                    className={s.link}
                    href={
                      modelPath(item, result.value.source) + "&compare=" + choices.join(",")
                    }
                  >
                    {identifierOf(item)}
                  </Link>
                  {right && (
                    <>
                      <Facts item={item} />
                      <Badge status={item.status} /> <Source item={item} />
                    </>
                  )}
                </>
              ) : (
                <Loading />
              )}
            </div>
          );
        })}
      </div>
      {items.length === 2 && <Ask items={items} />}
    </section>
  );
}
