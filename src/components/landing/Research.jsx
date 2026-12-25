import Link from "next/link";
import Icon from "@/components/ui/Icon";
import { Accordion } from "@/components/ui/Disclosure";
import { Reveal } from "./Motion";
import s from "./Overview.module.css";
import r from "./Research.module.css";

const checks = [
  ["File integrity", "Identify the exact file and revision you want to check."],
  ["Model fingerprints", "A SHA-256 digest gives that file a compact fingerprint."],
  ["Source references", "Find a reference digest published by a source you trust."],
  [
    "Manifest verification",
    "Compare each file path, size and digest against the release manifest.",
  ],
  [
    "Optional registry records",
    "A public record can provide another reference for the manifest.",
  ],
];

export function Verification() {
  return (
    <section id="verification" aria-labelledby="verification-heading" className={r.forest}>
      <div className={`rail ${s.chapter} ${s.split}`}>
        <Reveal>
          <p className="eyebrow">07 / Verification</p>
          <h2 id="verification-heading">Know what you hold.</h2>
          <p>
            Follow a file back to its release. A match confirms that the bytes agree with the
            reference. It cannot tell you whether the model is safe to run.
          </p>
          <Link className={s.link} href="/verify">
            Verify a file <Icon name="diagonal" />
          </Link>
          <div className={r.print} aria-hidden="true">
            <svg viewBox="0 0 400 200" fill="none">
              {Array.from({ length: 16 }, (_, i) => (
                <path
                  key={i}
                  d={`M${14 + i * 9} 175 C ${70 + i * 11} 160 ${52 + i * 7} ${34 + i * 6} 200 ${16 + i * 5} S${299 - i * 6} 150 ${383 - i * 10} 185`}
                />
              ))}
            </svg>
          </div>
        </Reveal>
        <ol className={r.checks}>
          {checks.map(([name, text], i) => (
            <li key={name}>
              <span>0{i + 1}</span>
              <h3>{name}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
const architecture = [
  [
    "Browser",
    "In use",
    "Overview search, file checks and question drafts run in this tab. You can review the publisher snapshots without an account.",
  ],
  [
    "AI Engine",
    "Optional",
    "The workspace starts with catalog rules. Choose a configured engine for local Ollama or opt in to Claude.",
  ],
  [
    "Model Metadata",
    "In use",
    "Each curated entry links a publisher, license and architecture to a specific revision and weights file.",
  ],
  [
    "Neon PostgreSQL",
    "Optional",
    "The shared index stores release metadata and source references. The model weights stay with their publishers.",
  ],
  [
    "Verification Worker",
    "In use",
    "A browser worker reads a local file in small pieces and compares its fingerprint without uploading it.",
  ],
  [
    "Read-only Registry",
    "Optional",
    "When configured, the server reads the publisher’s commitment and compares it with the catalog manifest.",
  ],
];

export function Technology() {
  return (
    <section
      id="technology"
      className={`rail ${s.chapter}`}
      aria-labelledby="technology-heading"
    >
      <Reveal>
        <p className="eyebrow">08 / Technology</p>
        <div className={s.headingRow}>
          <h2 id="technology-heading">Inside DIMIN.</h2>
          <Link className={s.link} href="/docs">
            Read the docs <Icon name="arrow" />
          </Link>
        </div>
      </Reveal>
      <fieldset className={r.map}>
        <legend>Select a component to see how it handles data.</legend>
        <div className={r.nodes}>
          <svg viewBox="0 0 400 340" fill="none" preserveAspectRatio="none" aria-hidden="true">
            <path d="M100 50H300M100 170H300M100 290H300M100 50V290 M300 50Q300 110 200 110T100 170" />
          </svg>
          {architecture.map(([name, status, description], i) => (
            <div key={name}>
              <input
                type="radio"
                id={"tech-" + i}
                aria-describedby={"info-" + i}
                name="component"
                defaultChecked={i === 0}
              />
              <label htmlFor={"tech-" + i}>
                <span>0{i + 1}</span>
                {name}
              </label>
              <div id={"info-" + i} className={r.detail}>
                <span className="technical">{status}</span>
                <h3>{name}</h3>
                <p>{description}</p>
              </div>
            </div>
          ))}
        </div>
      </fieldset>
    </section>
  );
}

const faq = [
  [
    "Where does the model information come from?",
    "The collection uses public Hugging Face publisher records. Expand a release and follow Publisher files to see its exact revision. These snapshots do not update automatically.",
  ],
  [
    "Can I verify a file here?",
    "Yes. Open Verify to calculate SHA-256 locally. Choose a file from a library release to compare its published digest. The publisher records alone do not establish a match.",
  ],
  [
    "Where does my question go?",
    "Opening a draft keeps it in this tab. Sending it submits the current question to DIMIN. Local only blocks remote AI. Claude requires a separate opt-in.",
  ],
  [
    "Can I run a model locally?",
    "In local development, you can select the owner’s configured Ollama model in workspace settings. The catalog interpreter works without an AI provider.",
  ],
  [
    "Do I need a wallet?",
    "No. The registry lookup is optional and read-only. You can explore every current release without connecting a wallet.",
  ],
];
export function Roadmap() {
  return (
    <section id="roadmap" className={r.roadmap} aria-labelledby="roadmap-heading">
      <div className={`rail ${s.split} ${s.chapter}`}>
        <Reveal>
          <p className="eyebrow">09 / Roadmap</p>
          <h2 id="roadmap-heading">What’s growing.</h2>
          <ol>
            {[
              [
                "Available",
                "Model monitor, release comparisons, local file checks and a research workspace",
              ],
              ["In Development", "Expanding the indexed collection"],
              ["Planned", "Automatic catalog sync"],
            ].map(([status, text]) => (
              <li key={status}>
                <span className="technical">{status}</span>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </Reveal>
        <div className={r.faq}>
          <h3>Frequently asked questions</h3>
          {faq.map(([title, text]) => (
            <Accordion key={title} title={title}>
              <p>{text}</p>
            </Accordion>
          ))}
          <Link className={s.link} href="/privacy">
            Read about privacy <Icon name="arrow" />
          </Link>
        </div>
      </div>
    </section>
  );
}
