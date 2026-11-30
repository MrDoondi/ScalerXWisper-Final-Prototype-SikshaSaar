"use client";

import { usePathname } from "next/navigation";
import styles from "./PageWash.module.css";

export function PageWash() {
  const pathname = usePathname();
  if (pathname === "/") {
    return null;
  }
  return (
    <div className={styles.wash} aria-hidden="true">
      <img className={styles.scene} src="/class-scene.png" alt="" />
      <img className={styles.vine} src="/vine-top.png" alt="" />
      <div className={styles.scrim} />
    </div>
  );
}
