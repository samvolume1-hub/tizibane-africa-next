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

function initialsFromName(name: string) {
  const parts = name.trim().split(/\\s+/).filter(Boolean);
  return parts.slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase() || "TM";
}

export function CommunityNavigation({ active }: { active: string }) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [expandedNavigation, setExpandedNavigation] = useState<string | null>(null);
  const [memberName, setMemberName] = useState("Community Member");
  const [memberInitials, setMemberInitials] = useState("TM");
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const navigationRef = useRef<HTMLElement>(null);
  const moreTriggerRef = useRef<HTMLButtonElement>(null);
  const profileTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setMoreOpen(false);
    setProfileOpen(false);
    setExpandedNavigation(null);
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
    if (!moreOpen && !profileOpen && !expandedNavigation) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !navigationRef.current?.contains(event.target) && !moreTriggerRef.current?.contains(event.target)) {
        setMoreOpen(false);
        setProfileOpen(false);
        setExpandedNavigation(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      const restoreProfileFocus = profileOpen;
      const restoreMoreFocus = moreOpen;
      setMoreOpen(false);
      setProfileOpen(false);
      setExpandedNavigation(null);
      if (restoreProfileFocus) {
        profileTriggerRef.current?.focus();
      } else if (restoreMoreFocus) moreTriggerRef.current?.focus();
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [moreOpen, profileOpen, expandedNavigation]);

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

  const profileMenu = (id: string, extraClass = "") => (
    <div className={`tizibane-profile-menu ${extraClass}`} id={id} aria-label="My Profile menu">
      <div className="tizibane-account-menu-section" aria-label="Account">
        <Link href="/home/profile" onClick={() => setProfileOpen(false)}>Open My Profile</Link>
        <Link href="/home/messages" onClick={() => setProfileOpen(false)}>Messages</Link>
        <Link href="/home/notifications" onClick={() => setProfileOpen(false)}>Notifications</Link>
      </div>
      <div className="tizibane-account-menu-section" aria-label="Account settings">
        <Link href="/home/settings" onClick={() => setProfileOpen(false)}>Settings &amp; Privacy</Link>
        <Link href="/home/blocked" onClick={() => setProfileOpen(false)}>Blocked Members</Link>
      </div>
      <form action={signOut} className="tizibane-account-menu-signout">
        <button type="submit" className="tizibane-signout-button danger">
          <span aria-hidden="true">↪</span><span>Log out</span>
        </button>
      </form>
    </div>
  );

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
    const currentWithin = item.children.some((child) => isCurrent(child.key));
    return (
      <div className="tizibane-nav-disclosure-wrap" key={item.label}>
        <button
          type="button"
          className="tizibane-nav-link tizibane-nav-disclosure"
          aria-haspopup="true"
          aria-expanded={expanded}
          aria-controls={menuId}
          aria-current={currentWithin ? "page" : undefined}
          onClick={() => {
            setExpandedNavigation((value) => value === item.key ? null : item.key);
            setProfileOpen(false);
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
          <NotificationBell />
          <div className="tizibane-shell-theme-control">
            <button
              type="button"
              className="tizibane-shell-theme"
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
              setProfileOpen(false);
              setExpandedNavigation(null);
            }}
          >
            <NavigationIcon name="more" />
            <span className="tizibane-shell-more-label">More</span>
          </button>
        </div>
      </header>

      <aside ref={navigationRef} className="tizibane-sidebar" aria-label="TIZIBANE navigation">
        <div className="tizibane-sidebar-profile">
          <span className="tizibane-profile-avatar" aria-hidden="true">{memberInitials}</span>
          <span className="tizibane-profile-copy">
            <strong>{memberName}</strong>
            <small>Community member</small>
          </span>
        </div>

        <button
          ref={profileTriggerRef}
          type="button"
          className="tizibane-nav-link tizibane-profile-destination"
          aria-haspopup="true"
          aria-expanded={profileOpen}
          aria-controls="tizibane-profile-menu-desktop"
          onClick={() => {
            setProfileOpen((value) => !value);
            setMoreOpen(false);
            setExpandedNavigation(null);
          }}
        >
          <NavigationIcon name="profile" className="tizibane-nav-icon" />
          <span className="tizibane-profile-button-copy">
            <strong>My Profile</strong>
            <small>View profile and account</small>
          </span>
          <span className="tizibane-profile-chevron" aria-hidden="true">
            <span className="tizibane-profile-action-label">OPEN</span>
            <span>{profileOpen ? "⌃" : "⌄"}</span>
          </span>
        </button>
        {profileOpen && profileMenu("tizibane-profile-menu-desktop")}

        <Link href="/home#post-body" className="tizibane-create-post">
          <span aria-hidden="true">＋</span>
          Create a Post
        </Link>

        <nav className="tizibane-nav-groups" aria-label="Main navigation">
          {navigationGroups.filter((group) => group.label !== "ADMINISTRATION" || isPlatformAdmin).map((group) => (
            <section className="tizibane-nav-group" key={group.label} aria-label={group.label}>
              <h2 className="tizibane-nav-group-title">{group.label}</h2>
              <div className="tizibane-nav-group-links">
                {group.items.map(renderNavigationItem)}
              </div>
            </section>
          ))}
        </nav>

        <div className="tizibane-sidebar-foot">A home for Zambian communities.</div>

        <nav className="tizibane-mobile-bar" aria-label="Mobile navigation">
          {mobileNavigationItems.map((item) => (item.key === "home" || item.key === "connect") ? (
            <div className="tizibane-mobile-nav-wrap" key={item.key}>
              <button
                type="button"
                className="tizibane-mobile-link tizibane-mobile-nav-trigger"
                aria-haspopup="true"
                aria-expanded={expandedNavigation === item.key}
                aria-controls={`tizibane-mobile-submenu-${item.key}`}
                aria-label={item.key === "home" ? "Activity menu" : "Spotlight menu"}
                onClick={() => {
                  setExpandedNavigation((value) => value === item.key ? null : item.key);
                  setProfileOpen(false);
                  setMoreOpen(false);
                }}
              >
                <NavigationIcon name={item.icon} />
                <span>{item.label}</span>
              </button>
              {expandedNavigation === item.key && (
                <div className="tizibane-mobile-nav-menu" id={`tizibane-mobile-submenu-${item.key}`}>
                  {navigationGroups.flatMap((group) => group.items).find((entry) => entry.key === item.key)?.children?.map((child) => (
                    <Link key={child.label} href={child.href} onClick={() => setExpandedNavigation(null)}>
                      <NavigationIcon name={child.icon} />
                      <span>{child.label}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <Link key={item.key} href={item.href} className="tizibane-mobile-link" aria-current={isCurrent(item.key) ? "page" : undefined} aria-label={item.label} title={item.label}>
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
