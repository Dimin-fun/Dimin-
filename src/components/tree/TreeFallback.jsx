import Image from "next/image";
import s from "./Tree.module.css";

/** @param {{priority?:boolean}} props */
export default function TreeFallback({ priority = false }) {
  return (
    <Image
      className={s.fallback}
      src="/images/tree-study.svg"
      unoptimized
      width={520}
      height={520}
      loading="eager"
      fetchPriority={priority ? "high" : "auto"}
      alt="Botanical tree with branching roots and a pair of terminal leaves"
    />
  );
}
