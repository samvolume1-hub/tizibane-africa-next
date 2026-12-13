"use client";

import { useRef } from "react";
import Link from "next/link";
import styles from "./member-discovery-rail.module.css";

type DiscoveryMember = {
  id: string;
  name: string;
  avatarUrl: string | null;
  avatarColor: string;
  initials: string;
  kind: "new" | "suggested";
};

export function MemberDiscoveryRail({ members }: { members: DiscoveryMember[] }) {
  const railRef = useRef<HTMLDivElement>(null);
  const scroll = (direction: -1 | 1) => {
    const rail = railRef.current;
    if (!rail) return;
    rail.scrollBy({ left: direction * Math.max(rail.clientWidth * 0.72, 220), behavior: "smooth" });
  };

  if (!members.length) {
    return <p className={styles.empty}>New community members and recommendations will appear here.</p>;
  }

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
      </div>
      <button className={styles.arrow} type="button" onClick={() => scroll(1)} aria-label="Show more members">›</button>
    </div>
  );
}
