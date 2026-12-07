"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { signOut } from "@/app/auth-actions";
import { NavigationIcon } from "@/components/navigation-icon";
import { NotificationBell } from "@/components/notification-bell";
import { createClient } from "@/lib/supabase/client";

type NavigationItem = { href: string; label: string; key: string; icon: string };
type NavigationGroup = { label: string; items: NavigationItem[] };

const navigationGroups: NavigationGroup[] = [
  {
    label: "COMMUNITY",
    items: [
      { href: "/home", label: "Activity", key: "home", icon: "activity" },
      { href: "/home/announcements", label: "Announcements", key: "announcements", icon: "announcements" },
      { href: "/home/blocked", label: "Blocked Members", key: "blocked", icon: "blocked" },
    ],
  },
  {
    label: "DISCOVERY",
    items: [
      { href: "/home/people", label: "Connections", key: "people", icon: "connect" },
      { href: "/home/people", label: "Find People", key: "people", icon: "people" },
    ],
  },
  {
    label: "SOCIAL",
    items: [
      { href: "/home/groups", label: "Groups", key: "groups", icon: "groups" },
      { href: "/home/groups", label: "Group Details", key: "groups", icon: "groups" },
      { href: "/home/people", label: "Member Profiles", key: "people", icon: "profile" },
      { href: "/home/stories", label: "Stories", key: "stories", icon: "stories" },
    ],
  },
  {
    label: "COMMUNICATION",
    items: [
      { href: "/home/messages", label: "Messages", key: "messages", icon: "messages" },
      { href: "/home/messages", label: "Conversations", key: "messages", icon: "messages" },
      { href: "/home/notifications", label: "Notifications", key: "notifications", icon: "notifications" },
    ],
  },
  {
    label: "EVENTS",
    items: [
      { href: "/home/events", label: "Events", key: "events", icon: "events" },
      { href: "/home/events", label: "Create Event", key: "events", icon: "events" },
    ],
  },
  {
    label: "ACCOUNT",
    items: [
      { href: "/home/profile", label: "My Profile", key: "profile", icon: "profile" },
      { href: "/home/settings", label: "Settings", key: "settings", icon: "settings" },
    ],
  },
  {
    label: "BUSINESS",
    items: [
      { href: "/home/premium", label: "Advertising", key: "premium", icon: "premium" },
      { href: "/home/premium", label: "Premium Advertising", key: "premium", icon: "premium" },
    ],
  },
  {
    label: "ADMINISTRATION",
    items: [
      { href: "/home/announcements", label: "Announcement Management", key: "announcements", icon: "announcements" },
      { href: "/home/premium", label: "Premium Admin", key: "premium", icon: "premium" },
      { href: "/home/settings", label: "Account Management", key: "settings", icon: "settings" },
    ],
  },
];

const mobileItems = [
  { href: "/home", label: "Activity", key: "home", icon: "activity" },
  { href: "/home/people", label: "People", key: "people", icon: "people" },
  { href: "/home/groups", label: "Groups", key: "groups", icon: "groups" },
  { href: "/home/messages", label: "Messages", key: "messages", icon: "messages" },
  { href: "/home/profile", label: "Profile", key: "profile", icon: "profile" },
];

function initialsFromName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts.slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase() || "TM";
}

export function CommunityNavigation({ active }: { active: string }) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [memberName, setMemberName] = useState("Community Member");
  const [memberInitials, setMemberInitials] = useState("TM");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const navigationRef = useRef<HTMLElement>(null);
  const moreTriggerRef = useRef<HTMLButtonElement>(null);
  const profileTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setMoreOpen(false);
    setProfileOpen(false);
    setConfirmSignOut(false);
  }, [pathname]);

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
    let alive = true;
    try {
      const supabase = createClient();
      void supabase.auth.getUser().then(async (result: { data: { user: User | null } }) => {
        const user = result.data.user;
        if (!alive || !user) return;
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
    if (!moreOpen && !profileOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !navigationRef.current?.contains(event.target)) {
        setMoreOpen(false);
        setProfileOpen(false);
        setConfirmSignOut(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      const restoreProfileFocus = profileOpen;
      setMoreOpen(false);
      setProfileOpen(false);
      setConfirmSignOut(false);
      if (restoreProfileFocus) profileTriggerRef.current?.focus();
      else moreTriggerRef.current?.focus();
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [moreOpen, profileOpen]);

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
          <NavigationIcon name="people" />
          <input name="q" type="search" placeholder="Search people, groups and communities..." aria-label="Search people, groups and communities" />
          <span className="tizibane-search-shortcut" aria-hidden="true">⌘ K</span>
        </form>
        <div className="tizibane-shell-actions">
          <NotificationBell />
          <Link href="/home/messages" className="tizibane-shell-icon" aria-label="Messages" title="Messages">
            <NavigationIcon name="messages" />
          </Link>
          <button type="button" className="tizibane-shell-theme" onClick={toggleTheme} aria-label={"Switch to " + (theme === "dark" ? "light" : "dark") + " mode"}>
            <span aria-hidden="true">{theme === "dark" ? "☼" : "☾"}</span>
            {theme === "dark" ? "Light" : "Dark"}
          </button>
          <Link href="/home/profile" className="tizibane-shell-avatar" aria-label="Open my profile">{memberInitials}</Link>
        </div>
      </header>

      <aside ref={navigationRef} className="tizibane-sidebar" aria-label="TIZIBANE navigation">
        <div className="tizibane-sidebar-profile">
          <button
            ref={profileTriggerRef}
            type="button"
            className="tizibane-profile-trigger"
            aria-expanded={profileOpen}
            aria-controls="tizibane-profile-menu"
            onClick={() => {
              setProfileOpen((value) => !value);
              setMoreOpen(false);
            }}
          >
            <span className="tizibane-profile-avatar">{memberInitials}</span>
            <span className="tizibane-profile-copy">
              <strong>Welcome back</strong>
              <small>{memberName}</small>
            </span>
            <span className="tizibane-profile-chevron" aria-hidden="true">⌄</span>
          </button>
          {profileOpen && (
            <div className="tizibane-profile-menu" id="tizibane-profile-menu">
              <Link href="/home/profile" onClick={() => setProfileOpen(false)}>My Profile</Link>
              <Link href="/home/settings" onClick={() => setProfileOpen(false)}>Settings</Link>
              {confirmSignOut ? (
                <div className="tizibane-signout-confirm" role="group" aria-label="Confirm sign out">
                  <span>Are you sure you want to sign out?</span>
                  <form action={signOut}><button type="submit">Yes, sign out</button></form>
                  <button type="button" onClick={() => setConfirmSignOut(false)}>Cancel</button>
                </div>
              ) : (
                <button type="button" onClick={() => setConfirmSignOut(true)}>Sign out</button>
              )}
            </div>
          )}
        </div>

        <Link href="/home#post-body" className="tizibane-create-post">
          <span aria-hidden="true">＋</span>
          Create a Post
        </Link>

        <nav className="tizibane-nav-groups" aria-label="Main navigation">
          {navigationGroups.map((group) => (
            <section className="tizibane-nav-group" key={group.label} aria-label={group.label}>
              <h2 className="tizibane-nav-group-title">{group.label}</h2>
              <div className="tizibane-nav-group-links">
                {group.items.map((item, index) => (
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
          {mobileItems.map((item) => (
            <Link key={item.key} href={item.href} className="tizibane-mobile-link" aria-current={isCurrent(item.key) ? "page" : undefined} aria-label={item.label}>
              <NavigationIcon name={item.icon} />
              <span>{item.label}</span>
            </Link>
          ))}
          <button
            type="button"
            ref={moreTriggerRef}
            className="tizibane-mobile-more-trigger"
            aria-label="More destinations"
            aria-expanded={moreOpen}
            aria-controls="tizibane-more-destinations"
            onClick={() => {
              setMoreOpen((value) => !value);
              setProfileOpen(false);
            }}
          >
            <NavigationIcon name="more" />
            <span>More</span>
          </button>
        </nav>

        <nav id="tizibane-more-destinations" className="tizibane-mobile-more-panel" aria-label="More destinations" hidden={!moreOpen}>
          {navigationGroups.map((group) => (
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
