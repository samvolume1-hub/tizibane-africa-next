"use client";

import { useRef, useState } from "react";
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

function DiscoveryAvatar({ member }: { member: DiscoveryMember }) {
  const [imageFailed, setImageFailed] = useState(false);
  const showPhoto = Boolean(member.avatarUrl) && !imageFailed;

  return (
    <span className={styles.avatar}>
      {showPhoto ? (
        <img
          src={member.avatarUrl!}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <span className={styles.fallback} style={{ background: member.avatarColor }} aria-hidden="true">
          <svg viewBox="0 0 48 48" focusable="false">
            <circle cx="24" cy="16" r="8" />
            <path d="M8.5 40c.8-8.1 6.9-13 15.5-13s14.7 4.9 15.5 13" />
          </svg>
        </span>
      )}
    </span>
  );
}

export function MemberDiscoveryRail({ members, shortcuts = [] }: { members: DiscoveryMember[]; shortcuts?: DiscoveryShortcut[] }) {
  const railRef = useRef<HTMLDivElement>(null);
  const scroll = (direction: -1 | 1) => {
    const rail = railRef.current;
    if (!rail) return;
    rail.scrollBy({ left: direction * Math.max(rail.clientWidth * 0.72, 220), behavior: "smooth" });
  };

  return (
    <div className={styles.railFrame}>
      <button className={styles.arrow} data-control-appearance="icon" type="button" onClick={() => scroll(-1)} aria-label="Show previous discoveries">‹</button>
      <div className={styles.rail} ref={railRef} aria-label="Discover TIZIBANE members and sections" tabIndex={0}>
        {members.map((member) => (
          <Link className={styles.member} href={"/home/member/" + member.id} key={member.id} aria-label={"View " + member.name + " profile"}>
            <DiscoveryAvatar member={member} />
            <span className={styles.name}>{member.name}</span>
          </Link>
        ))}
        {shortcuts.map((item) => (
          <Link className={styles.shortcut} href={item.href} key={item.label} aria-label={item.label + ": " + item.detail} title={item.detail}>
            <span className={styles.shortcutIcon} aria-hidden="true">{item.symbol}</span>
            <span className={styles.shortcutLabel}>{item.label}</span>
          </Link>
        ))}
      </div>
      <button className={styles.arrow} data-control-appearance="icon" type="button" onClick={() => scroll(1)} aria-label="Show more discoveries">›</button>
    </div>
  );
}
