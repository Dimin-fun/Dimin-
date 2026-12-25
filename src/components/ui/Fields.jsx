"use client";
import { useId, useRef } from "react";
import Icon from "./Icon";
import { IconButton } from "./Button";
import s from "./Controls.module.css";
/** @typedef {{label:string,hint?:string,error?:string}} Label */
/** @param {Label & {id:string,children:React.ReactNode}} props */
function Field({ id, label, hint, error, children }) {
  return (
    <div className={s.field}>
      <label htmlFor={id}>{label}</label>
      <div className={s.inputWrap}>{children}</div>
      {(hint || error) && (
        <span id={id + "-note"} role={error ? "alert" : undefined}>
          {error || hint}
        </span>
      )}
    </div>
  );
}
/** @param {Label & React.ComponentProps<"input"> & {before?:React.ReactNode,after?:React.ReactNode}} props */
export function Input({ id, label, hint, error, before, after, ...props }) {
  const uid = useId();
  const field = id ?? uid;
  return (
    <Field id={field} label={label} hint={hint} error={error}>
      {before}
      <input
        {...props}
        id={field}
        aria-invalid={error ? true : props["aria-invalid"]}
        aria-describedby={
          [props["aria-describedby"], (error || hint) && field + "-note"]
            .filter(Boolean)
            .join(" ") || undefined
        }
      />
      {after}
    </Field>
  );
}
/** @param {Label & {value:string,onChange:(value:string)=>void,placeholder?:string,disabled?:boolean,inputRef?:React.RefObject<HTMLInputElement|null>}} props */
export function SearchField({ value, onChange, inputRef, ...props }) {
  const fallback = useRef(/** @type {HTMLInputElement|null} */ (null));
  const ref = inputRef ?? fallback;
  return (
    <Input
      {...props}
      ref={ref}
      type="search"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      before={<Icon name="search" size={18} />}
      after={
        value ? (
          <IconButton
            label="Clear search"
            icon="close"
            disabled={props.disabled}
            onClick={() => {
              onChange("");
              ref.current?.focus();
            }}
          />
        ) : null
      }
    />
  );
}
/** @param {Label & React.ComponentProps<"select">} props */
export function Dropdown({ id, label, hint, error, ...props }) {
  const uid = useId();
  const field = id ?? uid;
  return (
    <Field id={field} label={label} hint={hint} error={error}>
      <select
        {...props}
        id={field}
        aria-invalid={error ? true : props["aria-invalid"]}
        aria-describedby={
          [props["aria-describedby"], (error || hint) && field + "-note"]
            .filter(Boolean)
            .join(" ") || undefined
        }
      />
      <Icon name="down" size={16} />
    </Field>
  );
}
