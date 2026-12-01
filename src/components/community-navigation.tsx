"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { signOut } from "@/app/auth-actions";
import { NavigationIcon } from "@/components/navigation-icon";
import { mobileNavigationItems, primaryNavigationItems, secondaryNavigationItems } from "@/components/navigation-items";
import { AppPageControls } from "@/components/app-page-controls";
import styles from "@/components/community-navigation.module.css";

const primaryItems = primaryNavigationItems.filter((item) => item.key !== "notifications");
const secondaryItems = secondaryNavigationItems;
const mobileItems = mobileNavigationItems;
const mobileOverflowItems = primaryItems.slice(mobileItems.length);

export function CommunityNavigation({ active }: { active: string }) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const [confirmMobileLogout, setConfirmMobileLogout] = useState(false);
  const [confirmSidebarLogout, setConfirmSidebarLogout] = useState(false);
  const navigationRef = useRef<HTMLElement>(null);
  const moreTriggerRef = useRef<HTMLButtonElement>(null);
  const desktopMoreTriggerRef = useRef<HTMLButtonElement>(null);
  const mobileMoreTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setMoreOpen(false);
    setConfirmMobileLogout(false);
    setConfirmSidebarLogout(false);
  }, [pathname]);

  useEffect(() => {
    if (!moreOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !navigationRef.current?.contains(event.target)) {
        setMoreOpen(false);
        setConfirmMobileLogout(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setMoreOpen(false);
      setConfirmMobileLogout(false);
      setConfirmSidebarLogout(false);

      // A responsive breakpoint can hide the original opener while the tray
      // remains open. Never restore keyboard focus to a hidden control.
      const opener = moreTriggerRef.current;
      if (opener?.getClientRects().length) {
        opener.focus();
      } else {
        const visibleFallback = [
          mobileMoreTriggerRef.current,
          desktopMoreTriggerRef.current,
        ].find((trigger) => trigger?.getClientRects().length);
        visibleFallback?.focus();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [moreOpen]);

  return (
    <>
      <aside
        ref={navigationRef}
        className={styles.sidebar}
        aria-label="TIZIBANE navigation"
      >
        <div className={styles.brand}>
          <span className={styles.brandMark} aria-hidden="true">T</span>
          <span className={styles.brandCopy}>
            <span className={styles.brandName}>TIZIBANE</span>
            <span className={styles.brandTagline}>Connect. Belong. Grow.</span>
          </span>
        </div>

        <div className={styles.sectionLabel}>Your community</div>
        <nav className={styles.primaryNav} aria-label="Main navigation">
          {primaryItems.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              className={styles.primaryLink}
              aria-current={active === item.key ? "page" : undefined}
              title={item.label}
            >
              <span className={styles.iconContainer}><NavigationIcon name={item.key} /></span>
              <span className={styles.primaryLabel}>{item.label}</span>
            </Link>
          ))}
        </nav>

        <button
          type="button"
          ref={desktopMoreTriggerRef}
          className={styles.desktopMoreTrigger}
          aria-label="More"
          aria-expanded={moreOpen}
          aria-controls="tizibane-more-destinations"
          onClick={(event) => {
            moreTriggerRef.current = event.currentTarget;
            setMoreOpen((value) => !value);
          }}
        >
          <span className={styles.iconContainer}><NavigationIcon name="more" /></span>
        </button>

        <div className={styles.sidebarActions} aria-label="Account controls">
          <Link
            href="/home/settings"
            className={styles.sidebarAction}
            aria-current={active === "settings" ? "page" : undefined}
            title="Settings"
          >
            <NavigationIcon name="settings" />
            <span>Settings</span>
          </Link>
          {confirmSidebarLogout ? (
            <div className={styles.sidebarLogoutConfirm} role="group" aria-label="Confirm sign out">
              <span>Are you sure you want to sign out?</span>
              <form action={signOut}><button type="submit">Yes, sign out</button></form>
              <button type="button" onClick={() => setConfirmSidebarLogout(false)}>Cancel</button>
            </div>
          ) : (
            <button type="button" className={styles.sidebarAction} onClick={() => setConfirmSidebarLogout(true)} title="Sign out">
              <NavigationIcon name="logout" />
              <span>Sign out</span>
            </button>
          )}
        </div>

        <div className={styles.sidebarFoot}>A home for Zambian communities.</div>

        <nav className={styles.mobileBar} aria-label="Mobile navigation">
          {mobileItems.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              className={styles.mobileLink}
              aria-current={active === item.key ? "page" : undefined}
              aria-label={item.label}
            >
              <NavigationIcon name={item.key} className={styles.mobileIcon} />
              <span className={styles.mobileLabel}>{item.key === "profile" ? "Profile" : item.label}</span>
            </Link>
          ))}

          <button
            type="button"
            ref={mobileMoreTriggerRef}
            className={styles.moreTrigger}
            aria-label="More destinations"
            aria-expanded={moreOpen}
            aria-controls="tizibane-more-destinations"
            onClick={(event) => {
              moreTriggerRef.current = event.currentTarget;
              setMoreOpen((value) => !value);
            }}
          >
            <NavigationIcon name="more" className={styles.mobileIcon} />
            <span className={styles.mobileLabel}>More</span>
          </button>
        </nav>

        <nav
          id="tizibane-more-destinations"
          className={styles.mobileMorePanel}
          aria-label="More destinations"
          hidden={!moreOpen}
        >
          {mobileOverflowItems.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              className={`${styles.moreLink} ${styles.mobileOnlyMoreLink}`}
              aria-current={active === item.key ? "page" : undefined}
              onClick={() => setMoreOpen(false)}
            >
              <NavigationIcon name={item.key} className={styles.moreIcon} />
              <span>{item.label}</span>
            </Link>
          ))}
          {secondaryItems.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              className={styles.moreLink}
              aria-current={active === item.key ? "page" : undefined}
              onClick={() => setMoreOpen(false)}
            >
              <NavigationIcon name={item.key} className={styles.moreIcon} />
              <span>{item.label}</span>
            </Link>
          ))}
          <div className={styles.mobileMoreFooter}>
            {confirmMobileLogout ? (
              <div className={styles.logoutConfirm} role="group" aria-label="Confirm sign out">
                <span>Are you sure you want to sign out?</span>
                <form action={signOut}><button type="submit">Yes, sign out</button></form>
                <button type="button" onClick={() => setConfirmMobileLogout(false)}>Cancel</button>
              </div>
            ) : (
              <button type="button" onClick={() => setConfirmMobileLogout(true)}>Sign out</button>
            )}
          </div>
        </nav>
      </aside>

      <nav className={styles.secondaryRail} aria-label="More community destinations">
        <div className={styles.primaryNav}>
          {secondaryItems.filter((item) => item.key !== "settings").map((item) => (
            <Link
              key={item.key}
              href={item.href}
              className={styles.primaryLink}
              aria-current={active === item.key ? "page" : undefined}
              title={item.label}
            >
              <span className={styles.iconContainer}><NavigationIcon name={item.key} /></span>
              <span className={styles.primaryLabel}>{item.label}</span>
            </Link>
          ))}
        </div>
        <AppPageControls />
      </nav>
    </>
  );
}
