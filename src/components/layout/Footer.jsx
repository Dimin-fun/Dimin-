import { Mark } from "@/components/brand/Wordmark";
import Link from "next/link";
import GitHubRepo from "./GitHubRepo";
import XProfile from "./XProfile";
import styles from "./Shell.module.css";

export default function Footer() {
  return (
    <footer className={`rail ${styles.footer}`}>
      <span className={styles.copyright}>
        <Mark small />© {new Date().getFullYear()} DIMIN
      </span>
      <nav aria-label="Footer">
        <Link href="/docs">Docs</Link>
        <Link href="/privacy">Privacy</Link>
        <Link href="/status">System Status</Link>
        <GitHubRepo />
        <XProfile />
      </nav>
    </footer>
  );
}
