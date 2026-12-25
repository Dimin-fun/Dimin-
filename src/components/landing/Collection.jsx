"use client";
import { useState } from "react";
import Link from "next/link";
import Icon from "@/components/ui/Icon";
import { SearchField } from "@/components/ui/Fields";
import { searchReleases } from "@/config/releases";
import { Reveal } from "./Motion";
import s from "./Overview.module.css";
import c from "./Collection.module.css";
const integers = new Intl.NumberFormat("en-US");

export default function Collection() {
  const [query, setQuery] = useState("");
  const items = searchReleases(query);
  return (
    <section id="collection" aria-labelledby="library-heading" className={`rail ${s.chapter}`}>
      <Reveal>
        <p className="eyebrow">05 / Model library</p>
        <div className={s.headingRow}>
          <h2 id="library-heading">Explore the collection.</h2>
          <Link className={s.link} href="/library">
            Library status <Icon name="diagonal" />
          </Link>
        </div>
      </Reveal>
      <div className={c.toolbar}>
        <p>
          Publisher snapshots from Hugging Face. Open a row for its revision and source files.
        </p>
        <SearchField
          label="Search releases"
          placeholder="Model or publisher"
          value={query}
          onChange={setQuery}
        />
      </div>
      <div className={c.table}>
        <div className={c.row} aria-hidden="true">
          <span>Model / Publisher</span>
          <span>Parameters</span>
          <span>File size</span>
          <span>License</span>
          <span>Verification</span>
        </div>
        <span role="status" className="sr-only">
          {items.length} matching releases
        </span>
        {items.map((m) => (
          <details key={m.revision}>
            <summary className={c.row}>
              <span>
                <strong>{m.name}</strong>
                <small>{m.publisher}</small>
              </span>
              <span>
                <span className={c.field}>Parameters </span>
                {(m.parameters / 1e6).toFixed(1)}M
              </span>
              <span>
                <span className={c.field}>File size </span>
                {(m.bytes / 1e6).toFixed(1)} MB
              </span>
              <span>
                <span className={c.field}>License </span>
                {m.license}
              </span>
              <span>Unverified</span>
              <Icon name="plus" />
            </summary>
            <div className={c.info}>
              <dl>
                <div>
                  <dt>Architecture</dt>
                  <dd>{m.architecture}</dd>
                </div>
                <div>
                  <dt>Parameters</dt>
                  <dd>{integers.format(m.parameters)}</dd>
                </div>
                <div>
                  <dt>Revision</dt>
                  <dd>{m.revision}</dd>
                </div>
                <div>
                  <dt>{m.file}</dt>
                  <dd>{integers.format(m.bytes)} bytes</dd>
                </div>
              </dl>
              <a href={m.source} className={s.link}>
                Publisher files <Icon name="diagonal" size={17} />
              </a>
            </div>
          </details>
        ))}
        {!items.length && (
          <p role="status">No matching releases. Try another publisher or clear the search.</p>
        )}
      </div>
    </section>
  );
}
