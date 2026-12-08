import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { navigationGroups, mobileNavigationItems } from "../src/components/navigation-items.ts";

const root = process.cwd();
const allItems = navigationGroups.flatMap((group) => group.items);

function collectPageFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = resolve(directory, entry.name);
    if (entry.isDirectory()) return collectPageFiles(fullPath);
    return entry.isFile() && entry.name === "page.tsx" ? [fullPath] : [];
  });
}

test("navigation prioritizes core social actions, then social features, then secondary and admin tools", () => {
  assert.deepEqual(navigationGroups.map((group) => group.label), [
    "START HERE",
    "SOCIAL EXPERIENCE",
    "MORE & ACCOUNT",
    "ADMINISTRATION",
  ]);
  assert.deepEqual(navigationGroups[0].items.map((item) => item.key), [
    "home", "people", "messages", "notifications",
  ]);
  assert.deepEqual(navigationGroups[1].items.map((item) => item.key), [
    "stories", "groups", "events", "connect",
  ]);
  assert.equal(navigationGroups[1].items.find((item) => item.key === "connect")?.label, "SPOTLIGHT");
  assert.equal(navigationGroups.at(-1)?.label, "ADMINISTRATION");
  assert.equal(allItems.length, 16);
  assert.ok(!allItems.some((item) => item.label === "Group Details" || item.label === "Conversations"));
});

test("every reference navigation destination resolves to an existing Next.js page", () => {
  for (const item of allItems) {
    const routePath = item.href.slice(1).split(/[?#]/)[0];
    const pagePath = resolve(root, "src/app", routePath, "page.tsx");
    assert.ok(existsSync(pagePath), "Missing page for " + item.label + ": " + pagePath);
  }
});

test("mobile navigation follows the five familiar social destinations", () => {
  assert.deepEqual(mobileNavigationItems.map((item) => item.label), [
    "Home", "Discover", "Create", "Messages", "Profile",
  ]);
  assert.equal(mobileNavigationItems[2].href, "/home#post-body");
});

test("every page active key is represented by the shared navigation or an explicit alias", () => {
  const configuredKeys = new Set([...allItems, ...mobileNavigationItems].map((item) => item.key));
  const pageFiles = collectPageFiles(resolve(root, "src/app/home"));
  const activeKeys = new Set();

  for (const pageFile of pageFiles) {
    const source = readFileSync(pageFile, "utf8");
    for (const match of source.matchAll(/<CommunityNavigation\s+active=["']([^"']+)["']/g)) {
      activeKeys.add(match[1]);
    }
  }

  assert.ok(activeKeys.size > 0, "No literal CommunityNavigation active keys were found");
  for (const key of activeKeys) {
    assert.ok(
      configuredKeys.has(key) || key === "activity" || key === "connect",
      "Unconfigured active key: " + key,
    );
  }
});

test("desktop shell matches the reference toolbar and grouped sidebar structure", () => {
  const navigationSource = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const navigationCss = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");

  assert.ok(navigationSource.includes('className="tizibane-shell-topbar"'));
  assert.ok(navigationSource.includes('className="tizibane-sidebar"'));
  assert.ok(navigationSource.includes('className="tizibane-nav-groups"'));
  assert.ok(navigationSource.includes('className="tizibane-create-post"'));
  assert.ok(navigationSource.includes('className="tizibane-profile-trigger"'));
  assert.ok(navigationSource.includes('className="tizibane-profile-menu"'));
  assert.ok(navigationSource.includes("<NotificationBell />"));
  assert.ok(navigationSource.includes('href="/home/messages"'));
  assert.ok(navigationSource.includes("toggleTheme"));
  assert.ok(navigationCss.includes("grid-template-rows: 84px minmax(0, 1fr)"));
  assert.ok(navigationCss.includes("grid-template-columns: 280px minmax(0, 1fr)"));
  assert.ok(navigationCss.includes("position: sticky"));
  assert.ok(navigationCss.includes('html[data-theme="dark"]'));
  assert.ok(navigationCss.includes(".tizibane-shell-search"));
});

test("the dashboard follows the supplied Activity, metrics and discovery-rail composition", () => {
  const home = readFileSync(resolve(root, "src/app/home/page.tsx"), "utf8");
  const homeLayout = readFileSync(resolve(root, "src/app/home/layout.tsx"), "utf8");
  const rootLayout = readFileSync(resolve(root, "src/app/layout.tsx"), "utf8");

  assert.ok(home.includes("YOUR COMMUNITY SPACE"));
  assert.ok(home.includes(">Activity</h1>"));
  assert.ok(home.includes("YOUR NETWORK"));
  assert.ok(home.includes("Community overview"));
  assert.ok(home.includes("View insights"));
  assert.ok(home.includes("Together, we build"));
  assert.ok(home.includes("Groups joined"));
  assert.ok(home.includes("Messages</strong>"));
  assert.ok(home.includes("Upcoming in Funzone"));
  assert.ok(home.includes("Suggested groups"));
  assert.ok(home.includes("Upcoming opportunities"));
  assert.ok(home.includes("THE TIZIBANE SPIRIT"));
  assert.match(home, /reference-home-columns[\s\S]*reference-feed-column[\s\S]*reference-right-rail/);
  assert.doesNotMatch(home, /<\/section>\s*<aside className="reference-right-rail"/);
  assert.ok(!home.includes("reference-story-viewer"));
  assert.ok(!home.includes("reference-stories-strip"));
  assert.ok(!homeLayout.includes("NotificationBell"));
  assert.ok(rootLayout.includes('import "./reference-layout.css";'));
});

test("dropdowns are layered above cards and parent content does not clip them", () => {
  const css = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");

  assert.match(css, /z-index:\s*5000 !important/);
  assert.match(css, /overflow:\s*visible/);
  assert.match(css, /\.tizibane-profile-menu\s*\{[\s\S]*?z-index:\s*6000;/);
  assert.match(css, /\.tizibane-mobile-more-panel\s*\{[\s\S]*?z-index:\s*6000;/);
  assert.match(css, /\.app-content :is\(\.post-card, \.event-card, \.module, \.composer, \.feature-activity-row\):has\(\.content-more-menu\[open\]\)[\s\S]*?z-index:\s*6500 !important/);
});

test("profile and mobile menus dismiss accessibly and restore focus", () => {
  const source = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");

  assert.match(source, /aria-expanded=\{profileOpen\}/);
  assert.match(source, /aria-expanded=\{moreOpen\}/);
  assert.match(source, /document\.addEventListener\("keydown", handleKeyDown\)/);
  assert.match(source, /document\.addEventListener\("pointerdown", handlePointerDown\)/);
  assert.match(source, /profileTriggerRef\.current\?\.focus\(\)/);
  assert.match(source, /moreTriggerRef\.current\?\.focus\(\)/);
});

test("administration destinations are only rendered after the platform-admin check", () => {
  const source = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const adminItems = navigationGroups.find((group) => group.label === "ADMINISTRATION")?.items ?? [];
  assert.match(source, /supabase\.rpc\("is_current_platform_admin"\)/);
  assert.match(source, /group\.label !== "ADMINISTRATION" \|\| isPlatformAdmin/);
  assert.deepEqual(adminItems.map((item) => item.href), [
    "/home/announcements/manage",
    "/home/premium/admin",
    "/home/premium/admin/accounts",
  ]);
});

test("mobile shell uses the reference bottom navigation and a scrollable More tray", () => {
  const css = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  const source = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");

  assert.match(css, /@media \(max-width: 820px\)/);
  assert.match(css, /\.tizibane-mobile-bar\s*\{[\s\S]*?grid-template-columns:\s*repeat\(5, minmax\(0, 1fr\)\)/);
  assert.match(css, /\.tizibane-mobile-more-panel\s*\{[\s\S]*?overflow-y:\s*auto/);
  assert.ok(source.includes("mobileNavigationItems.map("));
  assert.ok(source.includes('className="tizibane-shell-more"'));
  assert.ok(source.includes('id="tizibane-more-destinations"'));
  assert.ok(source.includes('href="/home/messages"'));
  assert.ok(source.includes("<NotificationBell />"));
});

test("Welcome and Login pages remain outside the authenticated shell selectors", () => {
  const css = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  assert.ok(css.includes("Public Welcome and Login pages are intentionally outside .app-layout"));
  assert.doesNotMatch(css, /body\s+\.(welcome-page|login-page)/);
});

test("the Events feature is branded FUNZONE throughout its visible navigation and dashboard interface", () => {
  const navigationSource = readFileSync(resolve(root, "src/components/navigation-items.ts"), "utf8");
  const funzonePage = readFileSync(resolve(root, "src/app/home/events/page.tsx"), "utf8");
  const managementMenu = readFileSync(resolve(root, "src/app/home/events/event-management-menu.tsx"), "utf8");
  const dashboard = readFileSync(resolve(root, "src/app/home/page.tsx"), "utf8");

  assert.equal(navigationGroups[1].items.find((item) => item.key === "events")?.label, "FUNZONE");
  assert.match(navigationSource, /label: "FUNZONE", key: "events"/);
  assert.match(funzonePage, /COMMUNITY FUNZONE/);
  assert.match(funzonePage, /<h1[^>]*>FUNZONE<\/h1>/);
  assert.match(funzonePage, /Create a Funzone activity/);
  assert.match(funzonePage, /Upcoming in Funzone/);
  assert.match(managementMenu, /Edit Funzone activity/);
  assert.match(managementMenu, /Cancel Funzone activity/);
  assert.match(dashboard, /Upcoming in Funzone/);
  assert.match(dashboard, /Explore Funzone/);
  assert.doesNotMatch(funzonePage, />Events<|Upcoming events|Create an event|Events are temporarily unavailable/);
});
