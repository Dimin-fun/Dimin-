"use client";
import { usePathname } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { IconButton, NavigationLink } from "@/components/ui/Button";
import Wordmark, { Mark } from "@/components/brand/Wordmark";
import { navigation } from "@/config/navigation";
import Icon from "@/components/ui/Icon";
import GitHubRepo from "./GitHubRepo";
import XProfile from "./XProfile";
import s from "./Shell.module.css";

export default function Header() {
  const pathname = usePathname();
  const header = useRef(/** @type {HTMLElement|null} */ (null));
  useEffect(() => {
    const node = header.current;
    if (!node) return;
    const update = () => node.toggleAttribute("data-scrolled", window.scrollY > 8);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  return (
    <header ref={header} className={s.header}>
      <div className={`rail ${s.bar}`}>
        <Wordmark />
        <Menu key={pathname} pathname={pathname} />
      </div>
    </header>
  );
}

/** @param {{pathname:string}} props */
function Menu({ pathname }) {
  const [open, setOpen] = useState(false);
  const nav = useRef(/** @type {HTMLElement|null} */ (null));
  const toggle = useRef(/** @type {HTMLButtonElement|null} */ (null));
  useEffect(() => {
    const menu = nav.current;
    if (!open || !menu) return;
    const close = () => setOpen(false);
    const desktop = window.matchMedia("(width > 920px)");
    const links = Array.from(menu.querySelectorAll("#links a"));
    /** @param {KeyboardEvent} event */
    function navigate(event) {
      if (event.key === "Escape") {
        close();
        toggle.current?.focus();
        return;
      }
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      const index = links.findIndex((link) => link === document.activeElement);
      const next =
        event.key === "ArrowDown" ? index + 1 : index < 0 ? links.length - 1 : index - 1;
      const target = links[(next + links.length) % links.length];
      if (target instanceof HTMLElement) target.focus();
    }
    /** @param {PointerEvent} event */
    function outside(event) {
      if (event.target instanceof Node && !nav.current?.contains(event.target)) close();
    }
    desktop.addEventListener("change", close);
    document.addEventListener("keydown", navigate);
    document.addEventListener("pointerdown", outside);
    return () => {
      desktop.removeEventListener("change", close);
      document.removeEventListener("keydown", navigate);
      document.removeEventListener("pointerdown", outside);
    };
  }, [open]);
  return (
    <nav
      ref={nav}
      aria-label="Primary"
      className={s.nav}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <IconButton
        ref={toggle}
        label={open ? "Close navigation" : "Open navigation"}
        icon={open ? "close" : "menu"}
        className={s.toggle}
        aria-expanded={open}
        aria-controls="links"
        onClick={() => setOpen(!open)}
      />
      <div id="links" className={s.links} data-open={open}>
        {navigation.map(({ href, name }) => (
          <NavigationLink
            key={href}
            href={href}
            active={pathname === href || (href !== "/" && pathname.startsWith(href + "/"))}
            onClick={() => {
              if (open && href === pathname) toggle.current?.focus();
              setOpen(false);
            }}
          >
            {href === "/" && <Mark small />}
            {name}
          </NavigationLink>
        ))}
      </div>
      <GitHubRepo />
      <XProfile />
      <NavigationLink
        href="/workspace"
        className={s.workspace}
        active={pathname === "/workspace"}
        onClick={() => setOpen(false)}
      >
        <span>
          <span className={s.verb}>Open </span>Workspace
        </span>
        <Icon name="diagonal" size={16} />
      </NavigationLink>
    </nav>
  );
}
