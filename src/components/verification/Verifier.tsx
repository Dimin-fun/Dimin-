"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { useCatalog } from "@/hooks/useCatalog";
import { identifierOf, modelPath, type Detail } from "@/shared/explorer";
import { manifestDigest, canonicalManifest } from "@/shared/manifest";
import { readJson } from "@/shared/readJson";
import { CopyButton } from "@/components/ui/CopyButton";
import Icon from "@/components/ui/Icon";
import { ErrorState } from "@/components/ui/Feedback";
import { Registry, Source, Badge, Observation } from "@/components/catalog/Records";
import { Loading } from "@/components/catalog/Frame";
import s from "@/components/catalog/Catalog.module.css";

type Job = {
  file: File;
  processed: number;
  digest?: string;
  state: "Reading" | "Cancelled" | "Failed" | "Complete";
};
function useHash() {
  const [job, set] = useState<Job>();
  const worker = useRef<Worker | null>(null);
  function stop() {
    worker.current?.terminate();
    worker.current = null;
  }
  useEffect(() => stop, []);
  function start(file: File) {
    stop();
    set({ file, processed: 0, state: "Reading" });
    function fail() {
      stop();
      set((last) => last && { ...last, state: "Failed" });
    }
    try {
      const w = new Worker(new URL("./hash.worker.ts", import.meta.url), { type: "module" });
      worker.current = w;
      w.onmessage = ({ data }) => {
        if (worker.current !== w) return;
        if (data.failed) return fail();
        set({
          file,
          processed: data.processed,
          digest: data.digest,
          state: data.digest ? "Complete" : "Reading",
        });
        if (data.digest) stop();
      };
      w.onerror = w.onmessageerror = () => {
        if (worker.current === w) fail();
      };
      w.postMessage(file);
    } catch {
      fail();
    }
  }
  function cancel() {
    stop();
    set((last) => last && { ...last, state: "Cancelled" });
  }
  return { job, start, cancel };
}
type Manifest = {
  model: string;
  revision: string;
  files: { path: string; bytes: string; sha256: string }[];
  digest: string;
};
function useManifest() {
  const [manifest, set] = useState<Manifest>();
  const [message, notify] = useState("");
  const generation = useRef(0);
  async function inspect(file: File) {
    const token = ++generation.current;
    set(undefined);
    notify("Inspecting…");
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error();
      const input = readJson(new Uint8Array(await file.arrayBuffer()));
      const parsed = JSON.parse(new TextDecoder().decode(canonicalManifest(input)));
      const digest = await manifestDigest(input);
      if (token === generation.current) {
        set({ ...parsed, digest });
        notify("Valid DIMIN v1 structure");
      }
    } catch {
      if (token === generation.current)
        notify("Invalid manifest. Choose a DIMIN v1 JSON file up to 2 MiB.");
    }
  }
  return { manifest, message, inspect };
}
function choose(input: HTMLInputElement, callback: (f: File) => void) {
  const file = input.files?.[0];
  if (file) callback(file);
  input.value = "";
}
export default function Verifier() {
  const p = useSearchParams();
  const id = p.get("model"),
    artifact = p.get("artifact"),
    version = p.get("version");
  const params = new URLSearchParams({
    source: p.get("source") || "index",
    version: version || "",
    cursor: p.get("cursor") || "0",
    limit: "20",
  });
  const valid = id && /^[a-z0-9-]{1,160}$/.test(id) && artifact && version;
  const { value, message, retry, retryable } = useCatalog<Detail>(
    valid ? "/api/models/" + id + "?" + params : "",
  );
  const item = value?.data;
  const reference = item?.artifacts.find((a) => a.id === artifact);
  const { job, start, cancel } = useHash();
  const inspection = useManifest();
  const manifest = inspection.manifest;
  const [mode, setMode] = useState<"manual" | "catalog" | "manifest" | null>(null);
  const active = mode ?? (id ? "catalog" : "manual");
  const [manual, write] = useState("");
  const [index, pick] = useState(0);
  const target =
    active === "catalog"
      ? reference
      : active === "manifest"
        ? manifest?.files[index]
        : undefined;
  const expected = active === "manual" ? manual.trim().toLowerCase() : (target?.sha256 ?? "");
  const invalid = expected !== "" && !/^[a-f0-9]{64}$/.test(expected);
  const result = !job?.digest
    ? (job?.state ?? "Ready")
    : invalid
      ? "Invalid reference"
      : !expected
        ? "Computed only"
        : expected === job.digest && (!target || target.bytes === String(job.file.size))
          ? "Match"
          : "Mismatch";
  return (
    <>
      <div className={s.duo}>
        <div className={s.sheet}>
          <p className="eyebrow">01 / Local file</p>
          <div className={s.drop}>
            <Icon name="shield" size={42} />
            <h2>{job?.file.name || "Select a file"}</h2>
            <p>
              {job
                ? job.file.size.toLocaleString("en-US") + " bytes"
                : "SHA-256 runs in a dedicated browser worker."}
            </p>
            <label className={s.primary}>
              {job ? "Change file" : "Choose file"}
              <input
                className="sr-only"
                type="file"
                aria-label="Choose local file"
                onChange={(e) => choose(e.currentTarget, start)}
              />
            </label>
          </div>
          <small>
            File contents and local filenames stay in this tab. Checks use 1 MiB chunks.
          </small>
          {job && (
            <div className={s.stack}>
              <progress
                aria-label="Hash progress"
                value={job.file.size ? job.processed / job.file.size : job.digest ? 1 : 0}
                max={1}
              />
              <div className={s.row}>
                <code>
                  {job.processed.toLocaleString("en-US")} /{" "}
                  {job.file.size.toLocaleString("en-US")} bytes processed
                </code>
                {job.state === "Reading" ? (
                  <button className={s.link} onClick={cancel}>
                    Cancel
                  </button>
                ) : (
                  <button className={s.link} onClick={() => start(job.file)}>
                    Retry
                  </button>
                )}
              </div>
              {job.state === "Failed" && (
                <p role="alert">File read failed. Retry or choose the file again.</p>
              )}
            </div>
          )}
        </div>
        <div className={s.stack}>
          <p className="eyebrow">02 / File integrity</p>
          {id && (
            <div className={s.stack}>
              {!valid ? (
                <p>Incomplete catalog link. Missing reference.</p>
              ) : message ? (
                <ErrorState message={message} retry={retryable ? retry : undefined} />
              ) : !item || !value ? (
                <Loading />
              ) : !reference ? (
                <p>Missing reference for this file.</p>
              ) : (
                <>
                  <Link className={s.link} href={modelPath(item, value.source)}>
                    {identifierOf(item)} ↗
                  </Link>
                  <code>
                    {item.revision}
                    <br />
                    {reference.path} · {reference.bytes} bytes
                  </code>
                  <small>
                    {reference.origin} digest · <Observation item={item} />
                  </small>
                  <div className={s.inline}>
                    <Source item={item} />
                    <button
                      className={s.link}
                      disabled={active === "catalog"}
                      onClick={() => setMode("catalog")}
                    >
                      Use catalog digest
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
          <label className={s.field}>
            Expected SHA-256 · {active === "manual" ? "optional" : active}
            <input
              autoComplete="off"
              spellCheck={false}
              placeholder="Paste a 64-character digest"
              value={active === "manual" ? manual : expected}
              aria-invalid={invalid}
              onChange={(e) => {
                setMode("manual");
                write(e.target.value);
              }}
            />
          </label>
          {invalid ? (
            <p role="alert">Enter exactly 64 hexadecimal characters.</p>
          ) : !expected ? (
            <p>Missing reference. You can still compute the digest.</p>
          ) : (
            <code>{expected}</code>
          )}
          {active === "manifest" && manifest && (
            <small>
              {manifest.model} · {manifest.files[index].path}
            </small>
          )}
          <h3>Computed SHA-256</h3>
          {job?.digest ? (
            <div className={s.identity}>
              <code>{job.digest}</code>
              <CopyButton value={job.digest} label="Copy computed digest" />
            </div>
          ) : (
            <small>Available after the file has been read.</small>
          )}
          <div role="status" className={s.row}>
            <h3>Result</h3>
            <Badge status={result} />
          </div>
          <p>
            A match confirms agreement with the chosen reference. It cannot establish safety,
            quality, authorship or license rights.
          </p>
          <Link className={s.link} href="/library">
            Choose a release in the library <Icon name="arrow" />
          </Link>
        </div>
      </div>
      <div className={s.duo}>
        <div className={s.stack}>
          <p className="eyebrow">03 / Manifest inspection</p>
          <h2>Inspect a manifest</h2>
          <p>
            Check the structure and canonical digest of a DIMIN v1 manifest locally. Use
            references only from a trusted source.
          </p>
          <label className={s.control}>
            Choose JSON
            <input
              type="file"
              className="sr-only"
              accept=".json,application/json"
              aria-label="Choose manifest"
              onChange={(e) =>
                choose(e.currentTarget, (file) => {
                  if (active === "manifest") {
                    write("");
                    setMode("manual");
                  }
                  pick(0);
                  void inspection.inspect(file);
                })
              }
            />
          </label>
          <span role="status">{inspection.message}</span>
          {manifest && (
            <>
              <code>
                {manifest.model} @ {manifest.revision}
              </code>
              <h3>Manifest SHA-256</h3>
              <div className={s.identity}>
                <code>{manifest.digest}</code>
                <CopyButton value={manifest.digest} label="Copy manifest digest" />
              </div>
              {item?.manifest && (
                <p>
                  Selected revision manifest ·{" "}
                  {item.manifest === manifest.digest ? "Match" : "Mismatch"}
                </p>
              )}
              <label className={s.field}>
                Manifest file
                <select
                  value={index}
                  onChange={(e) => {
                    pick(Number(e.target.value));
                    if (active === "manifest") {
                      write("");
                      setMode("manual");
                    }
                  }}
                >
                  {manifest.files.map((f, i) => (
                    <option key={f.path} value={i}>
                      {f.path}
                    </option>
                  ))}
                </select>
              </label>
              <code>
                {manifest.files[index].bytes} bytes · {manifest.files[index].sha256}
              </code>
              <button className={s.primary} onClick={() => setMode("manifest")}>
                Use file digest
              </button>
            </>
          )}
        </div>
        <div className={s.stack}>
          <p className="eyebrow">04 / Optional registry</p>
          {item && value ? (
            <Registry item={item} source={value.source} />
          ) : (
            <>
              <h3>Registry unavailable</h3>
              <p>
                Open a file from a catalog release to inspect its recorded manifest commitments.
                Local checks never submit your digest to a registry.
              </p>
            </>
          )}
        </div>
      </div>
    </>
  );
}
