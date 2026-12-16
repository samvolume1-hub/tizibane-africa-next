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
    <span className={`${styles.avatar} tz-discover-shadow`}>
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
  return (
    <svg className={styles.shortcutGlyph} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      {name === "spotlight" && (
        <>
          <defs><linearGradient id="discover-spotlight" x1="8" y1="5" x2="39" y2="43" gradientUnits="userSpaceOnUse"><stop stopColor="#FFE66D" /><stop offset=".48" stopColor="#FF9F43" /><stop offset="1" stopColor="#F04F91" /></linearGradient></defs>
          <path d="m24 3.5 5.2 14.3 14.3 5.2-14.3 5.2L24 42.5l-5.2-14.3L4.5 23l14.3-5.2L24 3.5Z" fill="url(#discover-spotlight)" stroke="#D94C83" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="m38 3 1.8 5.2L45 10l-5.2 1.8L38 17l-1.8-5.2L31 10l5.2-1.8L38 3Z" fill="#FFC94A" stroke="#F19B38" strokeWidth=".8" />
          <circle cx="11" cy="37" r="3" fill="#8D72E8" /><path d="m10 7 1.2 3.3 3.3 1.2-3.3 1.2L10 16l-1.2-3.3L5.5 11.5l3.3-1.2L10 7Z" fill="#59C7E8" />
          <path d="m21 12 3 8 8 3-8 3-3 8-3-8-8-3 8-3 3-8Z" fill="#FFF4C5" opacity=".7" />
        </>
      )}
      {name === "explore" && (
        <>
          <defs><linearGradient id="discover-explore" x1="8" y1="5" x2="40" y2="43" gradientUnits="userSpaceOnUse"><stop stopColor="#63D8F2" /><stop offset=".55" stopColor="#398CEB" /><stop offset="1" stopColor="#6656D9" /></linearGradient></defs>
          <circle cx="24" cy="24" r="19" fill="url(#discover-explore)" stroke="#397CCB" strokeWidth="1.2" />
          <circle cx="24" cy="24" r="14.5" fill="none" stroke="#E8FAFF" strokeWidth="1.2" opacity=".8" />
          <path d="m32.5 13.5-5.6 13.4-13.4 5.6 5.6-13.4 13.4-5.6Z" fill="#FFF5C7" stroke="#FFFFFF" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="m27 27-13.5 5.5 5.5-13.5L27 27Z" fill="#FFB45E" />
          <circle cx="24" cy="24" r="2.1" fill="#FFFFFF" stroke="#397CCB" strokeWidth="1" />
        </>
      )}
      {name === "business" && (
        <>
          <defs><linearGradient id="discover-business" x1="7" y1="7" x2="41" y2="42" gradientUnits="userSpaceOnUse"><stop stopColor="#FFB36B" /><stop offset=".52" stopColor="#F47778" /><stop offset="1" stopColor="#D84F83" /></linearGradient></defs>
          <rect x="5" y="14" width="38" height="28" rx="6" fill="url(#discover-business)" stroke="#D85B72" strokeWidth="1.2" />
          <path d="M16 14V10a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v4" fill="#FFE4B8" stroke="#D85B72" strokeWidth="2" />
          <path d="M5 24h38M20 24v4h8v-4" fill="none" stroke="#FFF8E9" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M10 18h28" stroke="#FFFFFF" strokeWidth="1.3" opacity=".55" strokeLinecap="round" />
          <circle cx="35" cy="34" r="2.2" fill="#FFE28B" />
        </>
      )}
      {name === "groups" && (
        <>
          <defs><linearGradient id="discover-groups" x1="5" y1="5" x2="42" y2="43" gradientUnits="userSpaceOnUse"><stop stopColor="#7FE7B2" /><stop offset=".55" stopColor="#2DBD9B" /><stop offset="1" stopColor="#168C9B" /></linearGradient></defs>
          <path d="M5 39c.7-8.1 5.5-12.5 13-12.5S30.3 30.9 31 39" fill="url(#discover-groups)" stroke="#178F83" strokeWidth="1.4" strokeLinejoin="round" />
          <circle cx="18" cy="15" r="8" fill="#FFD28C" stroke="#D88D56" strokeWidth="1.2" />
          <path d="M28 26c2.1-2.2 4.6-3.3 7.5-3.3 4.4 0 7.2 3.3 7.5 9.8" fill="#55C5D1" stroke="#168C9B" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="34" cy="14" r="6" fill="#9D8AF0" stroke="#6E63C6" strokeWidth="1.2" />
          <path d="M9 35c2.5-2.8 5.4-4.2 9-4.2s6.5 1.4 9 4.2" fill="none" stroke="#D8FFF0" strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
      {name === "funzone" && (
        <>
          <defs><linearGradient id="discover-funzone" x1="8" y1="7" x2="40" y2="42" gradientUnits="userSpaceOnUse"><stop stopColor="#FFE66D" /><stop offset=".5" stopColor="#FF9E43" /><stop offset="1" stopColor="#F15B78" /></linearGradient></defs>
          <path d="m8 27 19-19a4 4 0 0 1 5.7 0l7.3 7.3a4 4 0 0 1 0 5.7L21 40 8 27Z" fill="url(#discover-funzone)" stroke="#D96862" strokeWidth="1.3" strokeLinejoin="round" />
          <path d="m8 27-4 16 16-4" fill="#5CC7E7" stroke="#328FB9" strokeWidth="1.3" strokeLinejoin="round" />
          <path d="m25 13 10 10M29 9l5 5" stroke="#FFF8D8" strokeWidth="2" strokeLinecap="round" />
          <path d="m8 5 1.7 4.8 4.8 1.7-4.8 1.7L8 18l-1.7-4.8-4.8-1.7 4.8-1.7L8 5Z" fill="#8A78E8" />
          <path d="m39 27 1.4 3.6L44 32l-3.6 1.4L39 37l-1.4-3.6L34 32l3.6-1.4L39 27Z" fill="#64D6B4" />
          <circle cx="17" cy="31" r="2" fill="#FFF4C2" />
        </>
      )}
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
            <span className={`${styles.shortcutIcon} tz-discover-shadow`}><ShortcutIcon name={item.icon} /></span>
            <span className={styles.shortcutLabel}>{item.label}</span>
          </Link>
        ))}
      </div>
      <button className={styles.arrow} type="button" onClick={() => scroll(1)} aria-label="Show more discoveries">›</button>
    </div>
  );
}
