import styles from "./Shell.module.css";

export default function XProfile() {
  return (
    <a
      className={styles.social}
      href="https://x.com/Dimin_fun"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="DIMIN on X (opens in a new tab)"
      title="@Dimin_fun on X"
    >
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
        <path
          fillRule="evenodd"
          d="M1 2h6.7l5.57 7.4L19.76 2h2.54l-7.84 8.94L22.8 22h-6.7l-6.02-8L3.06 22H.52l8.37-9.55L1 2Zm3.5 1.72L17 20.28h2.3L6.8 3.72H4.5Z"
        />
      </svg>
    </a>
  );
}
