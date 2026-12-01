"use client";

import { useEffect, useState } from "react";
import { NavigationIcon } from "@/components/navigation-icon";
import styles from "@/components/community-navigation.module.css";

export function AppPageControls() {
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const updateVisibility = () => setShowTop(window.scrollY > 240);
    updateVisibility();
    window.addEventListener("scroll", updateVisibility, { passive: true });
    return () => window.removeEventListener("scroll", updateVisibility);
  }, []);

  if (!showTop) return null;

  return (
    <button type="button" className={`${styles.primaryLink} ${styles.utilityTopLink}`} onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} aria-label="Back to top" title="Top">
      <span className={styles.iconContainer}><NavigationIcon name="top" /></span>
      <span className={styles.primaryLabel}>Top</span>
    </button>
  );
}
