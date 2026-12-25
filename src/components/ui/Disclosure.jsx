"use client";
import { useState, useId } from "react";
import Icon from "./Icon";
import s from "./Controls.module.css";
/** @param {{title:string,children:React.ReactNode,name?:string}} props */
export function Accordion({ title, children, name }) {
  return (
    <details name={name} className={s.accordion}>
      <summary>
        {title}
        <Icon name="plus" size={18} />
      </summary>
      <div>{children}</div>
    </details>
  );
}
/** @param {{label:string,items:readonly {id:string,label:string,content:React.ReactNode}[]}} props */
export function Tabs({ label, items }) {
  const uid = useId();
  const [selected, setSelected] = useState(0);
  const active = items[selected] ? selected : 0;
  return (
    <div>
      <div role="tablist" aria-label={label} className={s.tabs}>
        {items.map(({ id, label }, i) => (
          <button
            type="button"
            key={id}
            role="tab"
            id={uid + "-tab-" + id}
            aria-controls={uid + "-panel-" + id}
            tabIndex={active === i ? 0 : -1}
            aria-selected={active === i}
            onClick={() => setSelected(i)}
            onKeyDown={(event) => {
              let target;
              switch (event.key) {
                case "ArrowRight":
                  target = (i + 1) % items.length;
                  break;
                case "ArrowLeft":
                  target = (i + items.length - 1) % items.length;
                  break;
                case "Home":
                  target = 0;
                  break;
                case "End":
                  target = items.length - 1;
                  break;
                default:
                  return;
              }
              event.preventDefault();
              setSelected(target);
              document.getElementById(uid + "-tab-" + items[target].id)?.focus();
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {items.map(({ id, content }, i) => (
        <div
          role="tabpanel"
          key={id}
          hidden={active !== i}
          tabIndex={0}
          aria-labelledby={uid + "-tab-" + id}
          id={uid + "-panel-" + id}
          className={s.panel}
        >
          {active === i && content}
        </div>
      ))}
    </div>
  );
}
