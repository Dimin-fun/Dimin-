"use client";
import { useSyncExternalStore } from "react";
import { Skeleton } from "@/components/ui/Feedback";
import { useDraft } from "@/state/draft";
import Icon from "@/components/ui/Icon";
import { labels } from "@/shared/chat";
import s from "@/app/workspace/Workspace.module.css";

const subscribe = () => () => {};
/** @param {{offline:boolean,busy:boolean,engine:import("@/shared/chat").Engine,settings:()=>void,send:(question:string)=>void,stop:()=>void,input:React.RefObject<HTMLTextAreaElement|null>}} props */
export default function Draft({ offline, busy, engine, settings, send, stop, input }) {
  const { question, setQuestion } = useDraft();
  // Wait until the local submit and shortcut handlers can accept private input.
  const interactive = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  if (!interactive)
    return (
      <div className={s.composer}>
        <Skeleton label="Preparing question input" />
      </div>
    );
  return (
    <div className={s.composer}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy && question.trim()) send(question);
        }}
      >
        <textarea
          ref={input}
          placeholder="Ask about models, files or verification…"
          aria-label="Your research draft"
          maxLength={2000}
          value={question}
          rows={2}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
        />
        <div className={s.line}>
          <button type="button" onClick={settings} className={s.mode}>
            {labels[engine]} <Icon name="down" size={15} />
          </button>
          {question && (
            <button
              type="button"
              className={s.erase}
              onClick={() => {
                setQuestion("");
                input.current?.focus();
              }}
            >
              Clear draft
            </button>
          )}
          {busy ? (
            <button type="button" className={s.submit} onClick={stop}>
              Stop
            </button>
          ) : (
            <button
              type="submit"
              className={s.submit}
              aria-label="Send question"
              disabled={!question.trim()}
            >
              <Icon name="arrow" />
            </button>
          )}
        </div>
      </form>
      <small>
        {engine === "claude"
          ? "Current question and public context go to Claude."
          : engine === "ollama"
            ? "Local Ollama · No remote AI"
            : offline
              ? "Ollama unavailable · Using catalog rules"
              : "Rule-based search · No AI provider"}{" "}
        · Shift + Enter for a new line
      </small>
    </div>
  );
}
