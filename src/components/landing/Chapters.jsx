import IndexPreview from "../monitor/IndexPreview";
import Link from "next/link";
import Icon from "@/components/ui/Icon";
import { Mark } from "@/components/brand/Wordmark";
import Specimen from "./Specimen";
import { RootLines, Reveal } from "./Motion";
import s from "./Overview.module.css";

export function Hero() {
  return (
    <section aria-labelledby="headline" className={`rail ${s.hero}`}>
      <div className={s.heroGrid}>
        <div className={s.intro}>
          <p className="eyebrow">DIMIN / AI MODEL EXPLORER</p>
          <h1 id="headline">
            See how AI <br />
            models{" "}
            <span>
              grow.
              <svg viewBox="0 0 240 18" fill="none" aria-hidden="true">
                <path d="M2 15Q91 -6 237 10Q110 2 2 17Z" fill="currentColor" />
              </svg>
            </span>
          </h1>
          <p className={s.summary}>
            Explore open AI models, trace their evolution, compare their capabilities and verify
            their files.
          </p>
          <div className={s.actions}>
            <a href="#tree" className="action">
              Explore the Tree <Icon name="down" size={18} />
            </a>
            <Link href="/workspace" className="action secondary">
              Open Workspace <Icon name="diagonal" size={17} />
            </Link>
          </div>
        </div>
        <Specimen />
      </div>
      <div className={s.scrollRow}>
        <a href="#roots">
          <span>
            <Icon name="arrow" size={17} />
          </span>
          Scroll to explore
        </a>
        <span className={s.rule} />
        <span>Fig. 01 &nbsp; / &nbsp; Model tree</span>
      </div>
    </section>
  );
}

const roots = [
  [
    "Source",
    "A publisher gives a model its name and describes what it was trained to do.",
    "source",
  ],
  [
    "Version",
    "Each revision fixes a point in its history, even as the model evolves.",
    "version",
  ],
  [
    "File",
    "A release contains files. Compare each file’s fingerprint with a trusted reference to check its integrity.",
    "file",
  ],
];
export function Roots() {
  return (
    <section
      id="roots"
      aria-labelledby="roots-heading"
      className={`rail ${s.chapter} ${s.split}`}
    >
      <Reveal>
        <p className="eyebrow">02 / Origins</p>
        <h2 id="roots-heading">Every model has a beginning.</h2>
        <Link className={s.link} href="/docs">
          Read the field guide <Icon name="arrow" />
        </Link>
      </Reveal>
      <div className={s.roots}>
        <RootLines />
        {roots.map(([title, text, id]) => (
          <Reveal key={title}>
            <h3>
              <Link href={"/docs#" + id}>
                {title} <Icon name="diagonal" size={16} />
              </Link>
            </h3>
            <p>{text}</p>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

export function Monitor() {
  return (
    <section id="monitor" aria-labelledby="monitor-heading" className={s.sage}>
      <div className={`rail ${s.chapter}`}>
        <Reveal>
          <p className="eyebrow">04 / Model monitor</p>
          <div className={s.headingRow}>
            <h2 id="monitor-heading">Follow every stage of growth.</h2>
            <Link className={s.link} href="/monitor">
              Open monitor <Icon name="diagonal" />
            </Link>
          </div>
        </Reveal>
        <IndexPreview />
      </div>
    </section>
  );
}

export function Closing() {
  return (
    <section id="explore" aria-labelledby="close-heading" className={`rail ${s.closing}`}>
      <Reveal>
        <div className={s.sprout}>
          <Mark />
        </div>
        <h2 id="close-heading">Find your next model.</h2>
        <a href="#collection" className="action">
          Explore the collection <Icon name="arrow" />
        </a>
      </Reveal>
      <nav aria-label="Explore DIMIN">
        <Link href="/monitor">Monitor</Link>
        <Link href="/library">Library</Link>
        <Link href="/workspace">Workspace</Link>
        <Link href="/verify">Verification</Link>
        <Link href="/docs">Documentation</Link>
        <a href="#top">
          Back to top <Icon name="arrow" size={16} />
        </a>
      </nav>
    </section>
  );
}
