"use client";
import { useId, useState, useRef, useEffect, useLayoutEffect } from "react";
import { IconButton } from "./Button";
import s from "./Controls.module.css";

/** @typedef {{open:boolean,title:string,onClose:()=>void,children:React.ReactNode}} OverlayProps */
/** @param {OverlayProps & {side?:boolean}} props */
function Dialog({ title, open, onClose, children, side = false }) {
  const uid = useId();
  const ref = useRef(/** @type {HTMLDialogElement|null} */ (null));
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || !open) return;
    dialog.showModal();
    return () => dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={uid}
      className={s.dialog}
      data-side={side}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      closedby="any"
    >
      <div className={s.dialogBar}>
        <h2 id={uid}>{title}</h2>
        <IconButton label="Close" icon="close" onClick={onClose} />
      </div>
      {open && children}
    </dialog>
  );
}
/** @param {OverlayProps} props */
export function Modal(props) {
  return <Dialog {...props} />;
}
/** @param {OverlayProps} props */
export function Drawer(props) {
  return <Dialog {...props} side />;
}

/** @param {{label:string,children:React.ReactNode}} props */
export function Tooltip({ label, children }) {
  const uid = useId();
  const [visible, setVisible] = useState(false);
  const root = useRef(/** @type {HTMLSpanElement|null} */ (null));
  useLayoutEffect(() => {
    const wrapper = root.current;
    const tip = wrapper?.querySelector('[role="tooltip"]');
    if (!visible || !wrapper || !tip) return;
    const header = document.querySelector("body > header");
    const place = () => {
      const trigger = wrapper.getBoundingClientRect();
      const top = header?.getBoundingClientRect().bottom ?? 0;
      const above = trigger.top - top;
      wrapper.toggleAttribute(
        "data-below",
        above < tip.getBoundingClientRect().height && above < innerHeight - trigger.bottom,
      );
    };
    /** @param {KeyboardEvent} event */
    function escape(event) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setVisible(false);
    }
    place();
    document.addEventListener("keydown", escape);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      document.removeEventListener("keydown", escape);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [visible]);
  return (
    <span
      ref={root}
      className={s.tooltip}
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={(event) => {
        if (!event.currentTarget.contains(document.activeElement)) setVisible(false);
      }}
    >
      <IconButton
        aria-describedby={uid}
        label={label}
        icon="info"
        onBlur={() => {
          if (!root.current?.matches(":hover")) setVisible(false);
        }}
        onFocus={() => setVisible(true)}
        onClick={() => setVisible(true)}
      />
      <span role="tooltip" hidden={!visible} id={uid}>
        {children}
      </span>
    </span>
  );
}

/** @param {{message:string,error?:boolean,onDismiss:()=>void,returnFocus?:React.RefObject<HTMLElement|null>}} props */
export function Toast({ message, error = false, onDismiss, returnFocus }) {
  const [focused, setFocused] = useState(false);
  function close() {
    onDismiss();
    returnFocus?.current?.focus();
  }
  useEffect(() => {
    if (error || focused) return;
    const timeout = window.setTimeout(onDismiss, 4000);
    return () => window.clearTimeout(timeout);
  }, [message, error, focused, onDismiss]);
  return (
    <div className={s.toast}>
      <span role={error ? "alert" : "status"}>{message}</span>
      <IconButton
        label="Dismiss"
        icon="close"
        onClick={close}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            close();
          }
        }}
      />
    </div>
  );
}
