import TreeViewport from "../tree/TreeViewport";
import Link from "next/link";
import s from "./Overview.module.css";

// Coordinates are shared with the 640-unit botanical plate.
const pins = [
  { name: "File", path: "M221 182 151 112H76", x: 221, y: 182, left: "11%", top: "17.5%" },
  {
    name: "Version",
    path: "M448 298 508 391H548",
    x: 448,
    y: 298,
    left: "86.5%",
    top: "61.1%",
    right: true,
  },
  { name: "Source", path: "M296 494 222 583H130", x: 296, y: 494, left: "19.5%", top: "91.1%" },
];
export default function Specimen() {
  return (
    <figure className={s.specimen} aria-label="Model provenance glossary">
      <svg viewBox="0 0 640 640" fill="none" stroke="currentColor" aria-hidden="true">
        <circle cx="320" cy="320" r="294" strokeDasharray="2 6" />
        <circle cx="320" cy="320" r="235" opacity=".42" />
        <path d="M320 4v632M4 320h632" opacity=".5" strokeDasharray="2 5" />
        <path
          d="M19 34h14m-7-7v14M607 34h14m-7-7v14M19 606h14m-7-7v14M607 606h14m-7-7v14"
          strokeWidth="1.3"
        />
      </svg>
      <TreeViewport />
      <svg viewBox="0 0 640 640" fill="none" aria-hidden="true">
        {pins.map(({ name, path, x, y }) => (
          <g key={name}>
            <path d={path} stroke="var(--paper)" strokeWidth="3" opacity=".75" />
            <path d={path} stroke="var(--leaf)" strokeWidth="1.2" />
            <circle cx={x} cy={y} r="14" fill="var(--surface)" opacity=".5" />
            <circle
              cx={x}
              cy={y}
              r="8"
              fill="var(--leaf)"
              stroke="var(--surface)"
              strokeWidth="2"
            />
            <circle cx={x} cy={y} r="3.5" fill="var(--energy)" />
          </g>
        ))}
      </svg>
      <figcaption>
        {pins.map(({ name, left, top, right }) => (
          <Link
            key={name}
            style={{ left, top }}
            data-right={!!right}
            href={"/docs#" + name.toLowerCase()}
          >
            {name}
          </Link>
        ))}
      </figcaption>
    </figure>
  );
}
