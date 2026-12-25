import { useMotionValue, useMotionValueEvent, useScroll, useTransform } from "motion/react";
import { useEffect, useState } from "react";

// Show a representative pose at each chapter's native fragment. Derive the
// active label independently so unequal mobile chapter heights stay in sync.
const poses = [0.105, 0.36, 0.62, 0.832, 1];
/** @param {React.RefObject<HTMLElement|null>} ref */
export function useTreeProgress(ref) {
  const { scrollY } = useScroll();
  const anchors = useMotionValue(/** @type {number[]} */ ([]));
  const chapter = useTransform(() => {
    const points = anchors.get(),
      y = scrollY.get();
    if (!points.length) return -1;
    for (let i = 0; i < points.length; i++) {
      const end = points[i];
      const start = i ? points[i - 1] : end - 180;
      if (y <= end) return i - 1 + Math.max(0, (y - start) / (end - start));
    }
    return points.length - 1;
  });
  const progress = useTransform(chapter, [-1, 0, 1, 2, 3, 4], [0, ...poses]);
  const selected = useTransform(chapter, (v) => Math.max(0, Math.round(v)));
  const [step, setStep] = useState(0);
  useMotionValueEvent(selected, "change", setStep);
  useEffect(() => {
    const scene = ref.current;
    if (!scene) return;
    const entries = Array.from(scene.querySelectorAll("article"));
    const measure = () => {
      const padding =
        parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      anchors.set(
        entries.map(
          (el) =>
            el.getBoundingClientRect().top +
            window.scrollY -
            (parseFloat(getComputedStyle(el).scrollMarginTop) || 0) -
            padding,
        ),
      );
    };
    const resize = new ResizeObserver(measure);
    resize.observe(scene);
    if (scene.parentElement) resize.observe(scene.parentElement);
    window.addEventListener("resize", measure);
    measure();
    return () => {
      resize.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [ref, anchors]);
  return { progress, step };
}
