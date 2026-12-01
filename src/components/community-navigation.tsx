"use client";

import Link from "next/link";
import { useState } from "react";
import { signOut } from "@/app/auth-actions";
import { NavigationIcon } from "@/components/navigation-icon";
import { mobileNavigationItems, primaryNavigationItems, secondaryNavigationItems } from "@/components/navigation-items";
import { AppPageControls } from "@/components/app-page-controls";
import styles from "@/components/community-navigation.module.css";

const primaryItems = primaryNavigationItems.filter((item) => item.key !== "notifications");
const secondaryItems = secondaryNavigationItems;
const mobileItems = mobileNavigationItems;

export function CommunityNavigation({ active }: { active: string }) {
  const [confirmSidebarLogout, setConfirmSidebarLogout] = useState(false);

  return (
    <>
      <aside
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

        <div className={styles.sectionLabel}>Explore more</div>
        <nav className={styles.secondarySidebarNav} aria-label="More community destinations">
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
        </nav>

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
        </nav>


      </aside>

      <AppPageControls />
    </>
  );
}
