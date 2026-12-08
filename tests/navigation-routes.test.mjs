import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { navigationGroups, mobileNavigationItems } from "../src/components/navigation-items.ts";

const root = process.cwd();
const allItems = navigationGroups.flatMap((group) =>
  group.items.flatMap((item) => [item, ...(item.children ?? [])]),
);

function collectPageFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = resolve(directory, entry.name);
    if (entry.isDirectory()) return collectPageFiles(fullPath);
    return entry.isFile() && entry.name === "page.tsx" ? [fullPath] : [];
  });
}

test("navigation gives Activity, Discovery, Groups and Spotlight clear priority", () => {
  assert.deepEqual(navigationGroups.map((group) => group.label), ["MAIN DESTINATIONS", "ADMINISTRATION"]);
  assert.deepEqual(navigationGroups[0].items.map((item) => item.key), ["home", "people", "groups", "connect"]);
  const activity = navigationGroups[0].items.find((item) => item.key === "home");
  assert.deepEqual(activity?.children?.map((item) => item.label), ["Activity Feed", "Stories", "FUNZONE"]);
  const spotlight = navigationGroups[0].items.find((item) => item.key === "connect");
  assert.deepEqual(spotlight?.children?.map((item) => item.label), [
    "Spotlight Home", "Business & Advertising", "Announcements", "Member Profiles",
  ]);
  assert.equal(navigationGroups.at(-1)?.label, "ADMINISTRATION");
  assert.equal(navigationGroups[0].items.length, 4);
});

test("My Profile menu groups account destinations and places Log out last", () => {
  const source = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const menu = source.slice(source.indexOf("const profileMenu"), source.indexOf("const renderNavigationItem"));
  const header = source.slice(source.indexOf("<header"), source.indexOf("</header>"));
  assert.ok(menu.includes('href="/home/profile" onClick={() => setProfileOpen(false)}>Open My Profile</Link>'));
  assert.ok(menu.includes('href="/home/messages" onClick={() => setProfileOpen(false)}>Messages</Link>'));
  assert.ok(menu.includes('href="/home/notifications" onClick={() => setProfileOpen(false)}>Notifications</Link>'));
  assert.ok(menu.includes('href="/home/blocked" onClick={() => setProfileOpen(false)}>Blocked Members</Link>'));
  assert.ok(menu.includes('href="/home/settings" onClick={() => setProfileOpen(false)}>Settings &amp; Privacy</Link>'));
  for (const match of menu.matchAll(/href="(\/home\/[^"]+)"/g)) {
    const routePath = match[1].slice(1).split(/[?#]/)[0];
    const pagePath = resolve(root, "src/app", routePath, "page.tsx");
    assert.ok(existsSync(pagePath), "Missing account destination page: " + pagePath);
  }
  assert.doesNotMatch(header, /signOut|Log out|tizibane-topbar-signout/);
  assert.match(menu, /className="tizibane-account-menu-section"/);
  assert.match(menu, /className="tizibane-account-menu-signout"/);
  assert.match(menu, /className="tizibane-signout-button danger"/);
  assert.ok(menu.indexOf("Settings &amp; Privacy") < menu.indexOf("Log out"));
  assert.match(source, /className="tizibane-nav-link tizibane-profile-destination"/);
  assert.match(source, /className="tizibane-mobile-account-group"/);
  assert.match(source, /aria-label="Account"/);
  assert.doesNotMatch(source, /tizibane-sidebar-signout|tizibane-mobile-signout/);
});

test("every desktop and nested destination resolves to an existing Next.js page", () => {
  for (const item of allItems) {
    const routePath = item.href.slice(1).split(/[?#]/)[0];
    const pagePath = resolve(root, "src/app", routePath, "page.tsx");
    assert.ok(existsSync(pagePath), "Missing page for " + item.label + ": " + pagePath);
  }
});

test("mobile navigation retains five compact primary destinations", () => {
  assert.deepEqual(mobileNavigationItems.map((item) => item.label), [
    "Activity", "Discover", "Create", "Spotlight",
  ]);
  assert.equal(mobileNavigationItems[2].href, "/home#post-body");
  const source = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  assert.match(source, /tizibane-mobile-nav-trigger/);
  assert.match(source, /tizibane-mobile-nav-menu/);
  assert.doesNotMatch(source, /tizibane-mobile-profile-trigger|mobileProfileTriggerRef/);
});

test("every page active key is represented by the shared navigation or an explicit alias", () => {
  const configuredKeys = new Set([...allItems, ...mobileNavigationItems].map((item) => item.key));
  const navigationSource = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const accountMenu = navigationSource.slice(navigationSource.indexOf("const profileMenu"), navigationSource.indexOf("const renderNavigationItem"));
  for (const match of accountMenu.matchAll(/href="\/home\/([^"]+)"/g)) configuredKeys.add(match[1]);
  const pageFiles = collectPageFiles(resolve(root, "src/app/home"));
  const activeKeys = new Set();
  for (const pageFile of pageFiles) {
    const source = readFileSync(pageFile, "utf8");
    for (const match of source.matchAll(/<CommunityNavigation\s+active=["']([^"']+)["']/g)) activeKeys.add(match[1]);
  }
  assert.ok(activeKeys.size > 0);
  for (const key of activeKeys) {
    assert.ok(configuredKeys.has(key) || key === "activity" || key === "connect", "Unconfigured active key: " + key);
  }
});

test("live notification bell is present in the authenticated toolbar at every breakpoint", () => {
  const source = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const bell = readFileSync(resolve(root, "src/components/notification-bell.tsx"), "utf8");
  const css = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  const header = source.slice(source.indexOf("<header"), source.indexOf("</header>"));
  assert.match(source, /import \{ NotificationBell \} from "@\/components\/notification-bell"/);
  assert.match(header, /<NotificationBell \/>/);
  assert.match(bell, /href="\/home\/notifications"/);
  assert.match(bell, /tizibane-notification-count/);
  assert.match(bell, /tizibane:notifications-read/);
  assert.match(css, /\.tizibane-shell-topbar \.tizibane-notification-bell/);
  assert.match(css, /\.tizibane-notification-count/);
  assert.match(css, /\.tizibane-shell-actions > :is\([\s\S]*?\.tizibane-notification-bell/);
  assert.ok(css.includes(".tizibane-shell-topbar .tizibane-notification-bell { flex-basis: 32px; width: 32px; height: 36px; }"), "The bell must retain compact mobile toolbar sizing");
});

test("desktop shell keeps account actions inside the profile menu", () => {
  const source = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const css = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  assert.ok(source.includes('className="tizibane-shell-topbar"'));
  assert.ok(source.includes('className="tizibane-sidebar"'));
  assert.ok(source.includes('className="tizibane-nav-groups"'));
  assert.ok(source.includes('className="tizibane-create-post"'));
  assert.ok(source.includes('className="tizibane-nav-link tizibane-profile-destination"'));
  assert.ok(source.includes("tizibane-profile-menu"));
  assert.ok(source.includes('className="tizibane-account-menu-signout"'));
  assert.ok(source.includes('className="tizibane-mobile-account-group"'));
  assert.ok(source.includes("toggleTheme"));
  assert.ok(css.includes(".tizibane-shell-search"));
  assert.match(css, /\.tizibane-topbar-signout\s*\{[\s\S]*?display: none !important/);
});

test("dropdowns layer above content and remain scrollable on small screens", () => {
  const css = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  assert.match(css, /z-index:\s*5000 !important/);
  assert.match(css, /overflow:\s*visible/);
  assert.match(css, /\.tizibane-profile-menu\s*\{[\s\S]*?z-index:\s*6000;/);
  assert.match(css, /\.tizibane-mobile-more-panel\s*\{[\s\S]*?overflow-y:\s*auto/);
  assert.match(css, /\.tizibane-mobile-profile-menu\s*\{[\s\S]*?bottom:\s*calc\(100% \+ 12px\)/);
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

test("administration destinations are rendered only after the platform-admin check", () => {
  const source = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const adminItems = navigationGroups.find((group) => group.label === "ADMINISTRATION")?.items ?? [];
  assert.match(source, /supabase\.rpc\("is_current_platform_admin"\)/);
  assert.match(source, /group\.label !== "ADMINISTRATION" \|\| isPlatformAdmin/);
  assert.deepEqual(adminItems.map((item) => item.href), [
    "/home/announcements/manage", "/home/premium/admin", "/home/premium/admin/accounts",
  ]);
});

test("Welcome and Login pages remain outside the authenticated shell selectors", () => {
  const css = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  assert.ok(css.includes("Public Welcome and Login pages are intentionally outside .app-layout"));
  assert.doesNotMatch(css, /body\s+\.(welcome-page|login-page)/);
});

test("FUNZONE remains nested under Activity and retains its real Events destination", () => {
  const activity = navigationGroups[0].items.find((item) => item.key === "home");
  const funzone = activity?.children?.find((item) => item.key === "events");
  const page = readFileSync(resolve(root, "src/app/home/events/page.tsx"), "utf8");
  const dashboard = readFileSync(resolve(root, "src/app/home/page.tsx"), "utf8");
  assert.equal(funzone?.label, "FUNZONE");
  assert.equal(funzone?.href, "/home/events");
  assert.match(page, /COMMUNITY FUNZONE/);
  assert.match(page, /<h1[^>]*>FUNZONE<\/h1>/);
  assert.match(page, /Create a Funzone activity/);
  assert.match(dashboard, /Upcoming in Funzone/);
});
