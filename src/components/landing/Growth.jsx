"use client";
import TreeViewport from "../tree/TreeViewport";
import { useTreeProgress } from "@/hooks/useTreeProgress";
import { useRef } from "react";
import { motion } from "motion/react";
import { releases } from "@/config/releases";
import Icon from "@/components/ui/Icon";
import s from "./Overview.module.css";
import g from "./Growth.module.css";

const model = releases[0];
const stages = [
  [
    "Source",
    "Each root represents a documented source. Start at the publisher’s repository and read the model card.",
    model.publisher + " / " + model.name,
  ],
  [
    "Model Family",
    "The trunk holds the collection. Each numbered branch represents a family, and its leaves stand for revisions and files.",
    "Qwen2.5",
  ],
  [
    "Revision",
    "A fixed revision identifies one snapshot. It lets another researcher return to the same files.",
    model.revision,
  ],
  [
    "Artifact",
    "The moving points illustrate information flow. This release stores its weights in a Safetensors file.",
    model.file + " · " + (model.bytes / 1e6).toFixed(1) + " MB",
  ],
  [
    "Verification",
    "Check the file against a trusted fingerprint for this revision. A match speaks to the bytes, not the model’s quality.",
    "File not verified by DIMIN",
  ],
];
export default function Growth() {
  const ref = useRef(null);
  const { step, progress: scrollYProgress } = useTreeProgress(ref);
  return (
    <section id="tree" ref={ref} className={`rail ${g.scene}`} aria-labelledby="tree-heading">
      <div className={g.plate}>
        <p className="eyebrow">03 / The growing tree</p>
        <h2 id="tree-heading">A release, layer by layer.</h2>
        <div className={g.botany}>
          <svg viewBox="0 0 400 400" fill="none" aria-hidden="true">
            <circle cx="200" cy="200" r="181" stroke="var(--edge)" strokeDasharray="1 6" />
            <motion.circle
              cx="200"
              cy="200"
              r="181"
              stroke="var(--leaf)"
              strokeWidth="1.5"
              className={s.progressLine}
              style={{ pathLength: scrollYProgress }}
            />
            <circle cx="200" cy="200" r="136" stroke="var(--line)" />
          </svg>
          <TreeViewport progress={scrollYProgress} />
        </div>
        <nav aria-label="Growth stages">
          {stages.map(([name], i) => (
            <a key={name} href={"#stage-" + i} aria-current={i === step ? "step" : undefined}>
              {name}
            </a>
          ))}
        </nav>
      </div>
      <div className={g.stages}>
        {stages.map(([name, text, example], i) => (
          <article key={name} id={"stage-" + i} data-current={i === step}>
            <div>
              <span className="technical">0{i + 1} / 05</span>
              <h3>{name}</h3>
              <p>{text}</p>
              <code>{example}</code>
              {i === 0 && (
                <a className={s.link} href={model.source}>
                  View publisher files <Icon name="diagonal" size={16} />
                </a>
              )}
              {i === 4 && (
                <a href="#collection" className={s.link}>
                  Explore releases <Icon name="arrow" />
                </a>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
