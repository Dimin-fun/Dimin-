"use client";
import { useRef } from "react";
import { Modal } from "@/components/ui/Overlays";
import { branches } from "./TreeDataAdapter";
import Icon from "@/components/ui/Icon";
import s from "./Tree.module.css";

/** @param {{selection:number|null,select:(index:number|null)=>void}} props */
export function Inspector({ selection, select }) {
  const list = useRef(/** @type {HTMLDivElement|null} */ (null));
  const record = branches[selection ?? 0];
  return (
    <Modal title="Model branches" open={selection !== null} onClose={() => select(null)}>
      <div className={s.inspector}>
        <small>
          Each family groups a publisher release. The branches do not imply shared training
          ancestry.
        </small>
        <div className={s.choices} ref={list} role="group" aria-label="Choose a model family">
          {branches.map(({ key, family }, i) => (
            <button
              type="button"
              key={key}
              aria-pressed={i === selection}
              onClick={() => select(i)}
              onKeyDown={(event) => {
                const advance = ["ArrowDown", "ArrowRight"].includes(event.key);
                if (!advance && !["ArrowUp", "ArrowLeft"].includes(event.key)) return;
                event.preventDefault();
                const next = (i + (advance ? 1 : -1) + branches.length) % branches.length;
                select(next);
                list.current?.querySelectorAll("button")[next].focus();
              }}
            >
              {i + 1} · {family}
            </button>
          ))}
        </div>
        {record ? (
          <div aria-live="polite">
            <h3>{record.name}</h3>
            <dl>
              {[
                ["Model ID", record.publicId],
                ["Publisher", record.publisher],
                ["Architecture", record.architecture],
                ["Revision", record.revision],
                ["Artifact", record.file + " · " + (record.bytes / 1e6).toFixed(1) + " MB"],
                ["Verification", "Unverified"],
              ].map(([name, value]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <a href={record.source}>
              Publisher files <Icon name="diagonal" size={16} />
            </a>
          </div>
        ) : (
          <p>No publisher releases available.</p>
        )}
      </div>
    </Modal>
  );
}
