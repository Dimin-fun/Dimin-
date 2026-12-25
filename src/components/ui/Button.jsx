import Link from "next/link";
import Icon from "./Icon";
import styles from "./Controls.module.css";

/** @typedef {{variant?:"primary"|"secondary",loading?:boolean}} Appearance */
/** @param {Appearance & React.ComponentProps<"button">} props */
export function Button({
  variant = "primary",
  loading = false,
  type = "button",
  children,
  className = "",
  disabled,
  ...props
}) {
  return (
    <button
      {...props}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading}
      className={`action ${variant} ${className}`}
    >
      {loading && <span className={styles.spinner} aria-hidden="true" />}
      {children}
    </button>
  );
}

/** @param {{label:string,icon:React.ComponentProps<typeof Icon>["name"],loading?:boolean} & Omit<React.ComponentProps<"button">,"children">} props */
export function IconButton({
  label,
  icon,
  loading = false,
  disabled,
  type = "button",
  className = "",
  ...props
}) {
  return (
    <button
      {...props}
      className={`${styles.iconButton} ${className}`}
      type={type}
      aria-label={label}
      disabled={disabled}
      aria-disabled={loading || props["aria-disabled"]}
      onClick={loading ? (event) => event.preventDefault() : props.onClick}
      aria-busy={loading}
    >
      {loading ? <span className={styles.spinner} /> : <Icon name={icon} />}
    </button>
  );
}

/** @param {React.ComponentProps<typeof Link> & {href:string,active?:boolean}} props */
export function NavigationLink({ active = false, href, children, ...props }) {
  const LinkType = href.startsWith("/api/") ? "a" : Link;
  return (
    <LinkType
      {...(href === "/" ? { prefetch: false } : {})}
      {...props}
      href={href}
      aria-current={active ? "page" : undefined}
    >
      {children}
    </LinkType>
  );
}
