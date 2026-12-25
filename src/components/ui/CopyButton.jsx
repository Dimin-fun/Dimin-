"use client";
import { useState, useCallback, useRef, useEffect } from "react";
import { IconButton } from "./Button";
import { Toast } from "./Overlays";

// Clipboard writes can settle out of order. Only the newest operation owns feedback.
/** @type {null | {dismiss:()=>void}} */
let currentCopy = null;

/** @param {{value:string,label?:string, disabled?:boolean}} props */
export function CopyButton({ value, label = "Copy", disabled = false }) {
  const button = useRef(/** @type {HTMLButtonElement|null} */ (null));
  const [state, setState] = useState(
    /** @type {"idle"|"copying"|"success"|"error"} */ ("idle"),
  );
  const dismiss = useCallback(() => setState("idle"), []);
  useEffect(
    () => () => {
      if (currentCopy?.dismiss === dismiss) currentCopy = null;
    },
    [dismiss],
  );

  async function copy() {
    currentCopy?.dismiss();
    const operation = { dismiss };
    currentCopy = operation;
    setState("copying");
    try {
      await navigator.clipboard.writeText(value);
      if (currentCopy === operation) setState("success");
    } catch {
      if (currentCopy === operation) setState("error");
    }
  }
  return (
    <>
      <IconButton
        ref={button}
        label={label}
        disabled={disabled}
        loading={state === "copying"}
        icon={state === "success" ? "check" : "copy"}
        onClick={copy}
      />
      {(state === "success" || state === "error") && (
        <Toast
          message={
            state === "success"
              ? "Copied to clipboard"
              : "Clipboard unavailable. Select the text to copy it manually."
          }
          error={state === "error"}
          onDismiss={dismiss}
          returnFocus={button}
        />
      )}
    </>
  );
}
