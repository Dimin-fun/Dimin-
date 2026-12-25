import Image from "next/image";
import Link from "next/link";
import styles from "./Wordmark.module.css";

/** @param {{small?:boolean}} props */
export function Mark({ small = false }) {
  return (
    <span className={styles.frame} data-small={small} aria-hidden="true">
      <Image
        src="/brand/mark.png"
        width={2048}
        height={2048}
        alt=""
        unoptimized
        loading="eager"
      />
    </span>
  );
}

export default function Wordmark() {
  return (
    <Link href="/" prefetch={false} aria-label="DIMIN home" className={styles.wordmark}>
      <Mark />
      Dimin
    </Link>
  );
}
