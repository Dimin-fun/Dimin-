"use client";
import { useRef } from "react";
import { motion, useInView, useScroll } from "motion/react";
import s from "./Overview.module.css";

/** @param {{children:React.ReactNode}} props */
export function Reveal({ children }) {
  const ref = useRef(null);
  const entered = useInView(ref, { once: true, margin: "0px 0px -4% 0px" });
  return (
    <div ref={ref} className={entered ? s.entered : undefined}>
      {children}
    </div>
  );
}

export function RootLines() {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 88%", "end 72%"] });
  return (
    <svg
      ref={ref}
      viewBox="0 0 100 300"
      preserveAspectRatio="none"
      fill="none"
      aria-hidden="true"
    >
      {[
        "M0 0 C42 12 28 36 100 14",
        "M0 0 C36 25 5 102 100 114",
        "M0 0 C62 50 -26 164 100 214",
        "M34 63 Q56 75 63 63 M40 86Q56 125 79 131 M30 140 Q6 175 22 218 Q38 254 19 299 M18 208 Q6 228 9 252 M45 176 Q46 221 72 243",
      ].map((d) => (
        <g key={d}>
          <path d={d} stroke="var(--line)" />
          <motion.path
            d={d}
            stroke="var(--edge)"
            className={s.progressLine}
            style={{ pathLength: scrollYProgress }}
          />
        </g>
      ))}
    </svg>
  );
}
