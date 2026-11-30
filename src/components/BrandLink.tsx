import Link from "next/link";
import styles from "./BrandLink.module.css";

export function BrandLink() {
  return (
    <Link className={styles.brand} href="/">
      <svg className={styles.mark} viewBox="0 0 28 22" aria-hidden="true">
        <rect x="1" y="8" width="3.2" height="6" rx="1.6" />
        <rect x="7.2" y="4" width="3.2" height="14" rx="1.6" />
        <rect x="13.4" y="1" width="3.2" height="20" rx="1.6" />
        <rect x="19.6" y="6" width="3.2" height="10" rx="1.6" />
      </svg>
      <span>SikshaSaar</span>
    </Link>
  );
}
