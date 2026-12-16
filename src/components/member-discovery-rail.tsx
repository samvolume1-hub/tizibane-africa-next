"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import styles from "./member-discovery-rail.module.css";

type ShortcutIconName = "spotlight" | "explore" | "business" | "groups" | "funzone";
type DiscoveryShortcut = { href: string; label: string; icon: ShortcutIconName; detail: string };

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

function ShortcutIcon({ name }: { name: ShortcutIconName }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg className={styles.shortcutGlyph} viewBox="0 0 40 40" aria-hidden="true" focusable="false" {...common}>
      {name === "spotlight" && <><path d="m20 4 3.5 10.5L34 18l-10.5 3.5L20 32l-3.5-10.5L6 18l10.5-3.5L20 4Z" /><path d="m32 27 1.7 4.3L38 33l-4.3 1.7L32 39l-1.7-4.3L26 33l4.3-1.7L32 27Z" /><path d="m8 3 1.2 3.8L13 8l-3.8 1.2L8 13 6.8 9.2 3 8l3.8-1.2L8 3Z" /></>}
      {name === "explore" && <><circle cx="20" cy="20" r="15" /><path d="m26.5 13.5-4.2 9.2-9.2 4.2 4.2-9.2 9.2-4.2Z" /><circle cx="20" cy="20" r="1.4" /></>}
      {name === "business" && <><rect x="5" y="13" width="30" height="21" rx="3" /><path d="M14 13V9a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v4M5 21h30M17 21v3h6v-3" /></>}
      {name === "groups" && <><circle cx="15" cy="14" r="5" /><circle cx="28" cy="15" r="4" /><path d="M5 33c.5-6 4-9 10-9s9.5 3 10 9M24 25c5-2 10 1 11 7" /></>}
      {name === "funzone" && <><path d="m7 24 17-17a3 3 0 0 1 4 0l5 5a3 3 0 0 1 0 4L16 33 7 24Z" /><path d="m7 24-3 10 10-3M22 12l6 6M25 4l1-3M34 8l3-2M35 23l4 1M14 7l-2-3" /><path d="m10 28 3 3" /></>}
    </svg>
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
      <button className={styles.arrow} type="button" onClick={() => scroll(-1)} aria-label="Show previous discoveries">‹</button>
      <div className={styles.rail} ref={railRef} aria-label="Discover TIZIBANE members and sections" tabIndex={0}>
        {members.map((member) => (
          <Link className={styles.member} href={"/home/member/" + member.id} key={member.id} aria-label={"View " + member.name + " profile"}>
            <DiscoveryAvatar member={member} />
            <span className={styles.name}>{member.name}</span>
          </Link>
        ))}
        {shortcuts.map((item) => (
          <Link className={styles.shortcut} href={item.href} key={item.label} aria-label={item.label + ": " + item.detail} title={item.detail}>
            <span className={styles.shortcutIcon}><ShortcutIcon name={item.icon} /></span>
            <span className={styles.shortcutLabel}>{item.label}</span>
          </Link>
        ))}
      </div>
      <button className={styles.arrow} type="button" onClick={() => scroll(1)} aria-label="Show more discoveries">›</button>
    </div>
  );
}
