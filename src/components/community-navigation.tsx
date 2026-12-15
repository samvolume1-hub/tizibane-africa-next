"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { signOut } from "@/app/auth-actions";
import { NavigationIcon } from "@/components/navigation-icon";
import { NotificationBell } from "@/components/notification-bell";
import { createClient } from "@/lib/supabase/client";
import { navigationGroups, mobileNavigationItems, type NavigationItem } from "@/components/navigation-items";
import { togglePerformanceMode } from "@/lib/performance-mode";

function initialsFromName(name: string) {
  const parts = name.trim().split(/\\s+/).filter(Boolean);
  return parts.slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase() || "TM";
}

export function CommunityNavigation({ active }: { active: string }) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const [expandedNavigation, setExpandedNavigation] = useState<string | null>(null);
  const [memberInitials, setMemberInitials] = useState("TM");
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [performanceMode, setPerformanceMode] = useState<"full" | "lite">("full");
  const navigationRef = useRef<HTMLElement>(null);
  const moreTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setMoreOpen(false);
    setExpandedNavigation(null);
  }, [pathname]);

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
    setPerformanceMode(document.documentElement.dataset.performance === "lite" ? "lite" : "full");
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
          setMemberInitials(resolvedInitials);
        }
      }).catch(() => undefined);
    } catch {
      // The visual shell can render without optional profile hydration.
    }
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!moreOpen && !expandedNavigation) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !navigationRef.current?.contains(event.target) && !moreTriggerRef.current?.contains(event.target)) {
        setMoreOpen(false);
        setExpandedNavigation(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      const restoreMoreFocus = moreOpen;
      setMoreOpen(false);
      setExpandedNavigation(null);
      if (restoreMoreFocus) moreTriggerRef.current?.focus();
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [moreOpen, expandedNavigation]);

  const toggleTheme = () => {
    const nextTheme = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = nextTheme;
    window.localStorage.setItem("tizibane-theme", nextTheme);
    setTheme(nextTheme);
  };

  const handlePerformanceModeToggle = () => {
    const nextMode = togglePerformanceMode(document.documentElement, window.localStorage, performanceMode);
    setPerformanceMode(nextMode);
  };

  const isCurrent = (key: string) => {
    if (active === key) return true;
    if (key === "home" && active === "activity") return true;
    if (key === "people" && active === "connect") return true;
    return false;
  };

  const renderNavigationItem = (item: NavigationItem) => {
    if (!item.children?.length) {
      return (
        <Link
          key={item.label}
          href={item.href}
          className="tizibane-nav-link"
          aria-current={isCurrent(item.key) ? "page" : undefined}
          title={item.label}
        >
          <NavigationIcon name={item.icon} className="tizibane-nav-icon" />
          <span>{item.label}</span>
        </Link>
      );
    }

    const expanded = expandedNavigation === item.key;
    const menuId = `tizibane-submenu-${item.key}`;
    const currentWithin = isCurrent(item.key) || item.children.some((child) => isCurrent(child.key));
    return (
      <div className="tizibane-nav-disclosure-wrap" key={item.label}>
        <button
          type="button"
          className="tizibane-nav-link tizibane-nav-disclosure"
          data-control-appearance="navigation"
          aria-haspopup="true"
          aria-expanded={expanded}
          aria-controls={menuId}
          aria-current={currentWithin ? "page" : undefined}
          onClick={() => {
            setExpandedNavigation((value) => value === item.key ? null : item.key);
            setMoreOpen(false);
          }}
        >
          <NavigationIcon name={item.icon} className="tizibane-nav-icon" />
          <span>{item.label}</span>
          <span className="tizibane-nav-chevron" aria-hidden="true">{expanded ? "⌃" : "⌄"}</span>
        </button>
        {expanded && (
          <div className="tizibane-nav-submenu" id={menuId}>
            {item.children.map((child) => (
              <Link
                key={child.label}
                href={child.href}
                aria-current={isCurrent(child.key) ? "page" : undefined}
                onClick={() => setExpandedNavigation(null)}
              >
                <NavigationIcon name={child.icon} />
                <span>{child.label}</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <header className="tizibane-shell-topbar" aria-label="TIZIBANE toolbar">
        <Link href="/home" className="tizibane-shell-brand" aria-label="TIZIBANE home">
          <span className="tizibane-shell-brand-mark" aria-hidden="true"><img src="/images/tizibane-africa-community.webp" alt="" width="46" height="46" /></span>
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
          <NotificationBell />
          <div className="tizibane-shell-performance-control">
            <button
              type="button"
              className="tizibane-shell-theme tizibane-shell-performance"
              data-control-appearance="icon"
              onClick={handlePerformanceModeToggle}
              aria-label={"Performance mode: " + (performanceMode === "lite" ? "Lite" : "Full") + ". Switch to " + (performanceMode === "lite" ? "Full" : "Lite") + " Mode"}
              aria-pressed={performanceMode === "lite"}
              data-performance-mode={performanceMode}
              title={"Currently using " + (performanceMode === "lite" ? "Lite" : "Full") + " Mode. Switch to " + (performanceMode === "lite" ? "Full" : "Lite") + " Mode"}
            >
              <NavigationIcon name={performanceMode === "lite" ? "gauge" : "zap"} />
            </button>
            <span className="tizibane-shell-performance-label" aria-live="polite">
              {performanceMode === "lite" ? "LITE MODE" : "FULL MODE"}
            </span>
          </div>
          <div className="tizibane-shell-theme-control">
            <button
              type="button"
              className="tizibane-shell-theme"
              data-control-appearance="icon"
              onClick={toggleTheme}
              aria-label={"Switch to " + (theme === "dark" ? "light" : "dark") + " mode"}
              title={"Currently using " + (theme === "dark" ? "dark" : "light") + " mode. Switch to " + (theme === "dark" ? "light" : "dark") + " mode"}
            >
              <NavigationIcon name={theme === "dark" ? "sun" : "moon"} />
            </button>
            <span className="tizibane-shell-theme-label" aria-live="polite">
              {theme === "dark" ? "DARK MODE" : "LIGHT MODE"}
            </span>
          </div>
        </div>
      </header>

      <aside ref={navigationRef} className="tizibane-sidebar" aria-label="TIZIBANE navigation">
        <Link href="/home#post-body" className="tizibane-create-post">
          <span aria-hidden="true">＋</span>
          Create a Post
        </Link>

        <nav className="tizibane-nav-groups" aria-label="Main navigation">
          {([
            {
              href: "/home",
              label: "Home / Activity Feed",
              key: "home",
              icon: "activity",
            },
            {
              href: "/home/profile",
              label: "My Profile",
              key: "profile",
              icon: "profile",
            },
            {
              href: "/home/messages",
              label: "Messages",
              key: "messages",
              icon: "messages",
            },
            {
              href: "/home/notifications",
              label: "Notifications",
              key: "notifications",
              icon: "notifications",
            },
            { href: "/home/people", label: "Find People", key: "people", icon: "people" },
            { href: "/home/groups", label: "Groups", key: "groups", icon: "groups" },
            {
              href: "/home/connect",
              label: "Spotlight",
              key: "connect",
              icon: "link",
              children: [
                { href: "/home/connect", label: "Spotlight Home", key: "connect", icon: "link" },
                { href: "/home/events", label: "FUNZONE", key: "events", icon: "events" },
                { href: "/home/premium", label: "Business Hub", key: "premium", icon: "premium" },
                { href: "/home/people", label: "Member Profiles", key: "people", icon: "profile" },
              ],
            },
            {
              href: "/home/settings",
              label: "More",
              key: "more",
              icon: "more",
              children: [
                { href: "/home/settings", label: "Settings & Privacy", key: "settings", icon: "settings" },
                { href: "/home/blocked", label: "Blocked Members", key: "blocked", icon: "blocked" },
              ],
            },
            ...(isPlatformAdmin ? [{
              href: "/home/announcements/manage",
              label: "Administration",
              key: "administration",
              icon: "settings",
              children: [
                { href: "/home/announcements/manage", label: "News", key: "announcements", icon: "announcements" },
                { href: "/home/premium/admin", label: "Premium", key: "premium", icon: "premium" },
                { href: "/home/premium/admin/accounts", label: "Accounts", key: "settings", icon: "settings" },
              ],
            }] : []),
          ] satisfies NavigationItem[]).map(renderNavigationItem)}
        </nav>

        <div className="tizibane-sidebar-foot">A home for Zambian communities.</div>

        <nav className="tizibane-mobile-bar" aria-label="Mobile navigation">
          {mobileNavigationItems.map((item) => item.key === "more" ? (
            <button
              key={item.key}
              type="button"
              ref={moreTriggerRef}
              className="tizibane-mobile-link tizibane-mobile-more-trigger"
              data-control-appearance="mobile-nav"
              aria-label="More destinations"
              aria-haspopup="true"
              aria-expanded={moreOpen}
              aria-controls="tizibane-more-destinations"
              onClick={() => {
                setMoreOpen((value) => !value);
                setExpandedNavigation(null);
              }}
            >
              <span className="tizibane-mobile-more-glyph" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span>{item.label}</span>
            </button>
          ) : (
            <Link
              key={item.key}
              href={item.href}
              className="tizibane-mobile-link"
              aria-current={isCurrent(item.key) ? "page" : undefined}
              aria-label={item.label}
              title={item.label}
            >
              <NavigationIcon name={item.icon} />
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>

        <nav id="tizibane-more-destinations" className="tizibane-mobile-more-panel" aria-label="More destinations" hidden={!moreOpen}>
          {navigationGroups.filter((group) => group.label !== "ADMINISTRATION" || isPlatformAdmin).map((group) => (
            <section className="tizibane-mobile-more-group" key={group.label}>
              <h2>{group.label}</h2>
              {group.items.map((item) => (
                <div key={group.label + item.label}>
                  <Link href={item.href} onClick={() => setMoreOpen(false)}>
                    <NavigationIcon name={item.icon} />
                    <span>{item.label}</span>
                  </Link>
                  {item.children?.map((child) => (
                    <Link key={child.label} href={child.href} onClick={() => setMoreOpen(false)}>
                      <NavigationIcon name={child.icon} />
                      <span>{child.label}</span>
                    </Link>
                  ))}
                </div>
              ))}
            </section>
          ))}
          <section className="tizibane-mobile-account-group" aria-label="Account">
            <h2>ACCOUNT</h2>
            <Link href="/home/profile" onClick={() => setMoreOpen(false)}><NavigationIcon name="profile" /><span>My Profile</span></Link>
            <Link href="/home/messages" onClick={() => setMoreOpen(false)}><NavigationIcon name="messages" /><span>Messages</span></Link>
            <Link href="/home/notifications" onClick={() => setMoreOpen(false)}><NavigationIcon name="notifications" /><span>Notifications</span></Link>
            <Link href="/home/settings" onClick={() => setMoreOpen(false)}><NavigationIcon name="settings" /><span>Settings &amp; Privacy</span></Link>
            <Link href="/home/blocked" onClick={() => setMoreOpen(false)}><NavigationIcon name="blocked" /><span>Blocked Members</span></Link>
            <form action={signOut} className="tizibane-account-menu-signout">
              <button type="submit" className="tizibane-signout-button danger">
                <span aria-hidden="true">↪</span><span>Log out</span>
              </button>
            </form>
          </section>
        </nav>
      </aside>
    </>
  );
}
