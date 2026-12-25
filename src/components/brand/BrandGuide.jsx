"use client";
import { useState, useRef } from "react";
import Image from "next/image";
import { colours, paper, leaf } from "@/config/brand";
import { contrast, isHexColour, bodyContrastLabel } from "@/lib/contrast";
import { Button } from "@/components/ui/Button";
import { Drawer, Modal, Tooltip } from "@/components/ui/Overlays";
import { Input, SearchField, Dropdown } from "@/components/ui/Fields";
import { StatusIndicator, EmptyState } from "@/components/ui/Feedback";
import { Tabs, Accordion } from "@/components/ui/Disclosure";
import { DataTable } from "@/components/ui/DataTable";
import { CopyButton } from "@/components/ui/CopyButton";
import s from "./Guide.module.css";

const artwork = [
  ["Transparent mark", "mark", "2048 × 2048 · Interface and navigation"],
  ["Browser icon", "favicon", "180 × 180 · Browser tabs"],
  ["Square logo", "square", "2048 × 2048 · Social sharing"],
];

export default function BrandGuide() {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("");
  return (
    <>
      <Tabs
        label="Brand reference"
        items={[
          {
            id: "palette",
            label: "Colours",
            content: (
              <Palette query={query} setQuery={setQuery} group={group} setGroup={setGroup} />
            ),
          },
          { id: "type", label: "Typography", content: <Typography /> },
          { id: "assets", label: "Logos", content: <Logos /> },
        ]}
      />
      <noscript>
        <Typography />
        <h2>Original logos</h2>
        {artwork.map(([name, file]) => (
          <p key={file}>
            <a className={s.download} download href={"/brand/" + file + ".png"}>
              Download PNG · {name}
            </a>
          </p>
        ))}
      </noscript>
    </>
  );
}

/** @param {{query:string,group:string,setQuery:(value:string)=>void,setGroup:(value:string)=>void}} props */
function Palette({ query, group, setQuery, setGroup }) {
  const search = useRef(/** @type {HTMLInputElement|null} */ (null));
  const term = query.trim().toLowerCase();
  const [open, setOpen] = useState(false);
  const matches = colours.filter(
    (item) =>
      (!group || item.group === group) &&
      [item.name, item.hex, "--" + item.token].some((value) =>
        value.toLowerCase().includes(term),
      ),
  );
  return (
    <div className={`grid-rail ${s.spread}`}>
      <div className={s.list}>
        <div className={s.filters}>
          <SearchField
            label="Find a colour"
            inputRef={search}
            placeholder="Name or hex value"
            value={query}
            onChange={setQuery}
          />
          <Dropdown label="Role" value={group} onChange={(e) => setGroup(e.target.value)}>
            <option value="">All roles</option>
            {["Ink", "Surface", "Detail"].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </Dropdown>
        </div>
        {matches.length ? (
          <DataTable
            caption="DIMIN colours"
            columns={["Colour", "Hex", "Copy"]}
            rows={matches.map(({ name, token, hex }) => ({
              id: token,
              cells: [
                <span key="name" className={s.name}>
                  <span
                    className={s.swatch}
                    style={{ backgroundColor: "var(--" + token + ")" }}
                  />
                  {name}
                </span>,
                <code key="hex">{hex}</code>,
                <CopyButton key="copy" value={hex} label={"Copy " + name} />,
              ],
            }))}
          />
        ) : (
          <EmptyState title="No matching colours">
            <p>Try another name or choose all roles.</p>
            <Button
              variant="secondary"
              onClick={() => {
                setQuery("");
                setGroup("");
                search.current?.focus();
              }}
            >
              Reset filters
            </Button>
          </EmptyState>
        )}
      </div>
      <aside className={s.notes}>
        <h2>
          Colour pairing
          <Tooltip label="About contrast">
            Contrast compares the lightness of text with its background.
          </Tooltip>
        </h2>
        <p>Use Leaf and Forest on Paper. Reserve Energy for small details on Forest.</p>
        <Button variant="secondary" onClick={() => setOpen(true)}>
          Check contrast
        </Button>
        <Drawer open={open} title="Text contrast" onClose={() => setOpen(false)}>
          <ContrastCheck />
        </Drawer>
      </aside>
    </div>
  );
}

function ContrastCheck() {
  const [foreground, setForeground] = useState(leaf);
  const [background, setBackground] = useState(paper);
  const ratio = contrast(foreground, background);
  return (
    <div className={s.check}>
      <Input
        label="Text colour"
        value={foreground}
        onChange={(e) => setForeground(e.target.value)}
        error={!isHexColour(foreground) ? "Enter a value such as #284E2E." : undefined}
      />
      <Input
        label="Background"
        value={background}
        onChange={(e) => setBackground(e.target.value)}
        error={!isHexColour(background) ? "Enter a value such as #F9F6E6." : undefined}
      />
      {ratio !== null && (
        <StatusIndicator tone={ratio >= 4.5 ? "ready" : "error"}>
          {bodyContrastLabel(ratio)}
        </StatusIndicator>
      )}
      <Button
        variant="secondary"
        disabled={ratio === null}
        onClick={() => {
          setBackground(foreground);
          setForeground(background);
        }}
      >
        Swap colours
      </Button>
    </div>
  );
}

function Typography() {
  return (
    <div className={s.type}>
      <h2>Geist Sans</h2>
      <p>
        Headings and body copy use the same family. The hero ranges from 44–58px on phones and
        80–100px on desktop.
      </p>
      <h2>Geist Mono</h2>
      <p>Technical labels and file details use 12–14px type with room between letters.</p>
    </div>
  );
}

function Logos() {
  const [open, setOpen] = useState(false);
  return (
    <div className={`grid-rail ${s.spread}`}>
      <div className={s.list}>
        <h2>The DIMIN sprout</h2>
        <p>
          Keep the leaf edges, texture and original proportions intact. Use the files at their
          original colours.
        </p>
        {artwork.map(([name, file, description]) => (
          <Accordion key={file} title={name} name="artwork">
            <p>{description}</p>
            <a
              className={s.download}
              aria-label={"Download PNG · " + name}
              download
              href={"/brand/" + file + ".png"}
            >
              Download PNG
            </a>
          </Accordion>
        ))}
      </div>
      <aside className={s.notes}>
        <Image
          className={s.square}
          src="/brand/square.png"
          width={2048}
          height={2048}
          unoptimized
          alt="DIMIN sprout on cream"
        />
        <Button variant="secondary" onClick={() => setOpen(true)}>
          Preview square logo
        </Button>
        <Modal open={open} title="Square logo" onClose={() => setOpen(false)}>
          <Image
            src="/brand/square.png"
            width={2048}
            height={2048}
            unoptimized
            alt="DIMIN sprout on cream"
          />
        </Modal>
      </aside>
    </div>
  );
}
