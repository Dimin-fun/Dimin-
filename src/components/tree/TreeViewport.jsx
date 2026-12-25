"use client";
import { Component, useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useMotionValue } from "motion/react";
import { useTreeMotion } from "@/state/tree";
import { branches } from "./TreeDataAdapter";
import { Inspector } from "./TreeInteraction";
import TreeFallback from "./TreeFallback";
import s from "./Tree.module.css";

const TreeScene = dynamic(() => import("./TreeScene"), { ssr: false });

/** @extends {Component<{children:React.ReactNode,onFailure:()=>void}>} */
class SceneBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFailure();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** @type {boolean|undefined} */
let supported;
function hasWebGL() {
  if (supported !== undefined) return supported;
  try {
    const test = document.createElement("canvas").getContext("webgl2");
    supported = Boolean(test);
    test?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    supported = false;
  }
  return supported;
}

/** @param {{nodes?:string[],active?:number,onPick?:(i:number)=>void,progress?:import("motion/react").MotionValue<number>}} props */
export default function TreeViewport({ progress, nodes, active, onPick }) {
  const wrapper = useRef(/** @type {HTMLDivElement|null} */ (null));
  const fixed = useMotionValue(1);
  const hero = !progress && !nodes;
  const { paused, toggle } = useTreeMotion();
  const [visible, setVisible] = useState(false);
  const [eligible, setEligible] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [selection, select] = useState(/** @type {number|null} */ (null));
  const fail = useCallback(() => {
    setFailed(true);
    setReady(false);
  }, []);
  const firstFrame = useCallback(() => setReady(true), []);
  useEffect(() => {
    const el = wrapper.current;
    if (!el) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let inView = false;
    const update = () => {
      const active = inView && !document.hidden;
      setVisible(active);
      if (reduce.matches) {
        setEligible(false);
        setReady(false);
      } else if (active) setEligible(hasWebGL());
    };
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      update();
    });
    observer.observe(el);
    reduce.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      reduce.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  const available = eligible && !failed;
  const running = available && visible && !paused && selection === null;
  return (
    <>
      <div
        ref={wrapper}
        className={s.viewport}
        data-view={hero ? "hero" : "growth"}
        data-renderer={ready ? "webgl" : "svg"}
        data-running={running}
      >
        <TreeFallback priority={hero} />
        {available && (ready || !paused) && (
          <div className={s.canvas} aria-hidden="true">
            <SceneBoundary onFailure={fail}>
              <TreeScene
                wrapper={wrapper}
                progress={progress ?? fixed}
                running={running}
                onFailure={fail}
                onReady={firstFrame}
              />
            </SceneBoundary>
          </div>
        )}
        {!hero &&
          branches.slice(0, 4).map(({ key, family }, i) => (
            <button
              key={key}
              hidden={nodes !== undefined && !nodes[i]}
              aria-pressed={nodes ? active === i : undefined}
              type="button"
              data-node={i}
              aria-haspopup={nodes ? undefined : "dialog"}
              aria-expanded={nodes ? undefined : selection === i}
              aria-label={"Inspect " + (nodes?.[i] ?? family) + " · " + (i + 1)}
              className={s.node}
              onClick={() => (onPick ? onPick(i) : select(i))}
            >
              <span>{i + 1}</span>
            </button>
          ))}
      </div>
      <div className={s.controls} data-hero={hero}>
        {available && (
          <button type="button" onClick={toggle}>
            <span className={paused ? s.play : s.pause} aria-hidden="true" />
            {paused ? "Resume motion" : "Pause motion"}
          </button>
        )}
        {!hero && !nodes && (
          <>
            {!available && <span>Static study</span>}
            <button type="button" aria-haspopup="dialog" onClick={() => select(0)}>
              Inspect models <span aria-hidden="true">↗</span>
            </button>
          </>
        )}
      </div>
      {!hero && !nodes && <Inspector selection={selection} select={select} />}
    </>
  );
}
