"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { NavigationIcon } from "@/components/navigation-icon";
import { NotificationBell } from "@/components/notification-bell";
import { createClient } from "@/lib/supabase/client";
import { navigationGroups, mobileNavigationItems } from "@/components/navigation-items";

function initialsFromName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts.slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase() || "TM";
}

export function CommunityNavigation({ active }: { active: string }) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const [memberName, setMemberName] = useState("Community Member");
  const [memberInitials, setMemberInitials] = useState("TM");
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const navigationRef = useRef<HTMLElement>(null);
  const moreTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
    let alive = true;
    try {
      const supabase = createClient();
      void supabase.auth.getUser().then(async (result: { data: { user: User | null } }) => {
        const user = result.data.user;
        if (!alive || !user) return;
        const { data: adminFlag } = await supabase.rpc("is_current_platform_admin");
        if (alive) setIsPlatformAdmin(adminFlag === true);
        let resolvedName =
          (typeof user.user_metadata?.display_name === "string" && user.user_metadata.display_name) ||
          user.email?.split("@")[0] ||
          "Community Member";
        let resolvedInitials = initialsFromName(resolvedName);
        try {
          const { data: profile } = await supabase
            .from("profiles")
            .select("display_name,initials")
            .eq("id", user.id)
            .maybeSingle();
          if (profile?.display_name) resolvedName = profile.display_name;
          if (profile?.initials) resolvedInitials = profile.initials;
          else resolvedInitials = initialsFromName(resolvedName);
        } catch {
          // The navigation remains usable if profile details are temporarily unavailable.
        }
        if (alive) {
          setMemberName(resolvedName);
          setMemberInitials(resolvedInitials);
        }
      }).catch(() => undefined);
    } catch {
      // The visual shell can render without optional profile hydration.
    }
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!moreOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !navigationRef.current?.contains(event.target) && !moreTriggerRef.current?.contains(event.target)) {
        setMoreOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setMoreOpen(false);
      moreTriggerRef.current?.focus();
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [moreOpen]);

  const toggleTheme = () => {
    const nextTheme = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = nextTheme;
    window.localStorage.setItem("tizibane-theme", nextTheme);
    setTheme(nextTheme);
  };

  const isCurrent = (key: string) => {
    if (active === key) return true;
    if (key === "home" && active === "activity") return true;
    if (key === "people" && active === "connect") return true;
    return false;
  };
  const activeLinkLabel = navigationGroups.flatMap((group) => group.items).find((item) => isCurrent(item.key))?.label;

  return (
    <>
      <header className="tizibane-shell-topbar" aria-label="TIZIBANE toolbar">
        <Link href="/home" className="tizibane-shell-brand" aria-label="TIZIBANE home">
          <span className="tizibane-shell-brand-mark" aria-hidden="true">T</span>
          <span className="tizibane-shell-brand-copy">
            <strong>TIZIBANE</strong>
            <small>AFRICA <i>•</i> CONNECT <i>•</i> GROW</small>
          </span>
        </Link>
        <form action="/home/people" method="get" role="search" className="tizibane-shell-search">
          <NavigationIcon name="search" />
          <input name="q" type="search" placeholder="Search people, groups and communities..." aria-label="Search people, groups and communities" />
          <span className="tizibane-search-shortcut" aria-hidden="true">⌘ K</span>
        </form>
        <div className="tizibane-shell-actions">
          <Link href="/home/profile" className="tizibane-shell-avatar" aria-label="Open my profile"><span className="tizibane-shell-avatar-initials">{memberInitials}</span><span className="tizibane-shell-avatar-label">My Profile</span></Link>
          <NotificationBell />
          <Link href="/home/messages" className="tizibane-shell-icon" aria-label="Messages" title="Messages">
            <NavigationIcon name="mail" />
          </Link>
          <button type="button" className="tizibane-shell-theme" onClick={toggleTheme} aria-label={"Switch to " + (theme === "dark" ? "light" : "dark") + " mode"}>
            <span aria-hidden="true">{theme === "dark" ? "☼" : "☾"}</span>
            {theme === "dark" ? "Light" : "Dark"}
          </button>
          <button
            type="button"
            ref={moreTriggerRef}
            className="tizibane-shell-more"
            aria-label="More destinations"
            aria-haspopup="true"
            aria-expanded={moreOpen}
            aria-controls="tizibane-more-destinations"
            onClick={() => {
              setMoreOpen((value) => !value);
            }}
          >
            <NavigationIcon name="more" />
          </button>
          
        </div>
      </header>

      <aside ref={navigationRef} className="tizibane-sidebar" aria-label="TIZIBANE navigation">
        <Link href="/home#post-body" className="tizibane-create-post">
          <span aria-hidden="true">＋</span>
          Create a Post
        </Link>

        <nav className="tizibane-nav-groups" aria-label="Main navigation">
          {navigationGroups.filter((group) => group.label !== "ADMINISTRATION" || isPlatformAdmin).map((group) => (
            <section className="tizibane-nav-group" key={group.label} aria-label={group.label}>
              <h2 className="tizibane-nav-group-title">{group.label}</h2>
              <div className="tizibane-nav-group-links">
                {group.items.map((item) => (
                  <Link
                    key={item.label}
                    href={item.href}
                    className="tizibane-nav-link"
                    aria-current={isCurrent(item.key) && item.label === activeLinkLabel ? "page" : undefined}
                    title={item.label}
                  >
                    <NavigationIcon name={item.icon} className="tizibane-nav-icon" />
                    <span>{item.label}</span>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </nav>

        <div className="tizibane-sidebar-foot">A home for Zambian communities.</div>

        <nav className="tizibane-mobile-bar" aria-label="Mobile navigation">
          {mobileNavigationItems.map((item) => (
            <Link key={item.key} href={item.href} className="tizibane-mobile-link" aria-current={isCurrent(item.key) ? "page" : undefined} aria-label={item.key === "profile" ? "My Profile" : item.label} title={item.key === "profile" ? "My Profile" : item.label}>
              <NavigationIcon name={item.icon} />
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>

        <nav id="tizibane-more-destinations" className="tizibane-mobile-more-panel" aria-label="More destinations" hidden={!moreOpen}>
          {navigationGroups.filter((group) => group.label !== "START HERE" && (group.label !== "ADMINISTRATION" || isPlatformAdmin)).map((group) => (
            <section className="tizibane-mobile-more-group" key={group.label}>
              <h2>{group.label}</h2>
              {group.items.map((item) => (
                <Link key={group.label + item.label} href={item.href} onClick={() => setMoreOpen(false)}>
                  <NavigationIcon name={item.icon} />
                  <span>{item.label}</span>
                </Link>
              ))}
            </section>
          ))}
        </nav>
      </aside>
    </>
  );
}
