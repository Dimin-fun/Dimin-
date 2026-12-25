"use client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useRef } from "react";
import { useDraft } from "@/state/draft";
import { Mark } from "@/components/brand/Wordmark";
import { Button } from "@/components/ui/Button";
import Icon from "@/components/ui/Icon";
import { Reveal } from "./Motion";
import s from "./Overview.module.css";
import w from "./WorkspacePreview.module.css";

const examples = [
  "How do I compare two revisions?",
  "Which files contain weights?",
  "What does a checksum prove?",
];
export default function WorkspacePreview() {
  const router = useRouter();
  const { question: text, setQuestion: setText } = useDraft();
  const input = useRef(/** @type {HTMLTextAreaElement|null} */ (null));
  return (
    <section
      id="workspace"
      className={`rail ${s.chapter} ${s.split} ${w.workspace}`}
      aria-labelledby="workspace-heading"
    >
      <Reveal>
        <p className="eyebrow">06 / AI workspace</p>
        <h2 id="workspace-heading">Ask. Explore. Understand.</h2>
        <p>
          Start with a question about a release. Carry your draft into the workspace and use the
          field guide to plan your research.
        </p>
        <Link href="/workspace" className={s.link}>
          Open Workspace <Icon name="diagonal" />
        </Link>
      </Reveal>
      <form
        className={w.composer}
        onSubmit={(event) => {
          event.preventDefault();
          if (!text.trim()) return;
          useDraft.getState().setQuestion(text.trim());
          router.push("/workspace");
        }}
      >
        <label htmlFor="question">
          <Mark small />
          Research question
        </label>
        <textarea
          id="question"
          aria-describedby="draft-note"
          ref={input}
          placeholder="What would you like to explore?"
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={2000}
          rows={3}
        />
        <div className={w.examples}>
          {examples.map((question) => (
            <button
              type="button"
              key={question}
              onClick={() => {
                setText(question);
                input.current?.focus();
              }}
            >
              {question}
            </button>
          ))}
        </div>
        <small id="draft-note">
          Draft only. Choose an engine and send in the workspace. Reloading clears your draft.
        </small>
        <Button type="submit" disabled={!text.trim()}>
          Open draft in Workspace <Icon name="arrow" size={17} />
        </Button>
      </form>
    </section>
  );
}
