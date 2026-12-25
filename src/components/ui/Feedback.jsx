import { Button } from "./Button";
import s from "./Controls.module.css";
/** @typedef {{label?:React.ReactNode,title:React.ReactNode,level?:1|2|3,children?:React.ReactNode}} HeadingProps */
/** @param {HeadingProps} props */
export function SectionHeading({ label, title, level = 2, children }) {
  const Tag = level === 1 ? "h1" : level === 2 ? "h2" : "h3";
  return (
    <header className={s.heading}>
      {label && <p className="eyebrow">{label}</p>}
      <Tag>{title}</Tag>
      {children}
    </header>
  );
}
/** @param {{children:React.ReactNode,tone?:"neutral"|"ready"|"pending"|"error"}} props */
export function StatusIndicator({ children, tone = "neutral" }) {
  return (
    <span className={s.status} role="status" data-tone={tone}>
      {children}
    </span>
  );
}
/** @param {{label?:string}} props */
export function Skeleton({ label = "Loading" }) {
  return (
    <div role="status" className={s.skeleton}>
      <span className="sr-only">{label}</span>
    </div>
  );
}
/** @param {HeadingProps} props */
export function EmptyState({ children, ...props }) {
  return (
    <section className={s.empty}>
      <SectionHeading {...props} />
      {children}
    </section>
  );
}
/** @param {{message:string,retry?:()=>void}} props */
export function ErrorState({ message, retry }) {
  return (
    <section className={s.error}>
      <p role="alert">{message}</p>
      {retry && <Button onClick={() => retry()}>Try again</Button>}
    </section>
  );
}
