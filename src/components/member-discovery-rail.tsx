"use client";

import { useRef } from "react";
import Link from "next/link";
import styles from "./member-discovery-rail.module.css";

type DiscoveryShortcut = { href: string; label: string; symbol: string; detail: string };

type DiscoveryMember = {
  id: string;
  name: string;
  avatarUrl: string | null;
  avatarColor: string;
  initials: string;
  kind: "new" | "suggested";
};

export function MemberDiscoveryRail({ members, shortcuts = [] }: { members: DiscoveryMember[]; shortcuts?: DiscoveryShortcut[] }) {
  const railRef = useRef<HTMLDivElement>(null);
  const scroll = (direction: -1 | 1) => {
    const rail = railRef.current;
    if (!rail) return;
    rail.scrollBy({ left: direction * Math.max(rail.clientWidth * 0.72, 220), behavior: "smooth" });
  };

  return (
    <div className={styles.railFrame}>
      <button className={styles.arrow} type="button" onClick={() => scroll(-1)} aria-label="Show previous members">‹</button>
      <div className={styles.rail} ref={railRef} aria-label="Discover TIZIBANE members" tabIndex={0}>
        {members.map((member) => (
          <Link className={styles.member} href={"/home/member/" + member.id} key={member.id} aria-label={"View " + member.name + " profile"}>
            <span className={styles.avatar}>
              {member.avatarUrl
                ? <img src={member.avatarUrl} alt="" loading="lazy" decoding="async" />
                : <span className={styles.fallback} style={{ background: member.avatarColor }}>{member.initials}</span>}
            </span>
            <span className={styles.name}>{member.name}</span>
          </Link>
        ))}
        {shortcuts.map((item) => (
          <Link className={styles.shortcut} href={item.href} key={item.label} aria-label={item.label + ": " + item.detail}>
            <span className={styles.shortcutIcon} aria-hidden="true">{item.symbol}</span>
            <span className={styles.shortcutLabel}>{item.label}</span>
            <span className={styles.shortcutDetail}>{item.detail}</span>
          </Link>
        ))}
      </div>
      <button className={styles.arrow} type="button" onClick={() => scroll(1)} aria-label="Show more members">›</button>
    </div>
  );
}
