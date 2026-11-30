"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./PhoneTabs.module.css";

export function PhoneTabs() {
  const pathname = usePathname();
  const studentsOn = pathname === "/roster" || pathname.startsWith("/report/student");
  const classOn = pathname === "/class" || pathname.startsWith("/class/");

  return (
    <nav className={styles.bar} aria-label="Phone pages">
      <Link href="/roster" aria-current={studentsOn ? "page" : undefined}>
        Students
      </Link>
      <Link href="/class" aria-current={classOn ? "page" : undefined}>
        Class log
      </Link>
    </nav>
  );
}
