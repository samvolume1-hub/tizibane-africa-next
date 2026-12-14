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

test("My Profile, Messages and Notifications are independent top-level sidebar links", () => {
  const source = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const start = source.indexOf("{([");
  const end = source.indexOf("] satisfies NavigationItem[]).map(renderNavigationItem)", start);
  assert.ok(start >= 0 && end > start, "The primary sidebar destination list must be present");
  const primary = source.slice(start, end);
  const profileIndex = primary.indexOf('href: "/home/profile"');
  const messagesIndex = primary.indexOf('href: "/home/messages"');
  const notificationsIndex = primary.indexOf('href: "/home/notifications"');
  assert.ok(profileIndex >= 0 && messagesIndex > profileIndex && notificationsIndex > messagesIndex,
    "Profile, Messages and Notifications must appear as separate destinations in order");
  const profileBlock = primary.slice(profileIndex, primary.indexOf("},", profileIndex));
  const messagesBlock = primary.slice(messagesIndex, primary.indexOf("},", messagesIndex));
  const notificationsBlock = primary.slice(notificationsIndex, primary.indexOf("},", notificationsIndex));
  assert.match(profileBlock, /label: "My Profile"/);
  assert.match(profileBlock, /key: "profile"/);
  assert.doesNotMatch(profileBlock, /children:|aria-haspopup|tizibane-nav-chevron/);
  assert.match(messagesBlock, /label: "Messages"/);
  assert.match(messagesBlock, /key: "messages"/);
  assert.doesNotMatch(messagesBlock, /children:/);
  assert.match(notificationsBlock, /label: "Notifications"/);
  assert.match(notificationsBlock, /key: "notifications"/);
  assert.doesNotMatch(notificationsBlock, /children:/);
  assert.match(source, /if \(!item\.children\?\.length\)\s*\{\s*return \(\s*<Link[\s\S]*?href=\{item\.href\}/);
  assert.match(source, /<Link(?: prefetch=\{false\})? href="\/home\/profile"[\s\S]*?<Link(?: prefetch=\{false\})? href="\/home\/messages"[\s\S]*?<Link(?: prefetch=\{false\})? href="\/home\/notifications"/);
});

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

test("account destinations remain in the mobile More panel without the stray sidebar profile panels", () => {
  const source = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const menu = source.slice(source.indexOf('id="tizibane-more-destinations"'), source.indexOf("</nav>", source.indexOf('id="tizibane-more-destinations"')));
  const header = source.slice(source.indexOf("<header"), source.indexOf("</header>"));
  assert.match(menu, /href="\/home\/profile"/);
  assert.match(menu, /href="\/home\/messages"/);
  assert.match(menu, /href="\/home\/notifications"/);
  assert.match(menu, /href="\/home\/blocked"/);
  assert.match(menu, /href="\/home\/settings"/);
  assert.match(menu, /className="tizibane-account-menu-signout"/);
  assert.doesNotMatch(header, /signOut|Log out/);
  assert.doesNotMatch(source, /tizibane-sidebar-profile|tizibane-profile-destination|tizibane-profile-menu|profileOpen/);
});
test("every desktop and nested destination resolves to an existing Next.js page", () => {
  for (const item of allItems) {
    const routePath = item.href.slice(1).split(/[?#]/)[0];
    const pagePath = resolve(root, "src/app", routePath, "page.tsx");
    assert.ok(existsSync(pagePath), "Missing page for " + item.label + ": " + pagePath);
  }
});

test("mobile navigation presents four clear destinations in the approved order", () => {
  assert.deepEqual(mobileNavigationItems.map((item) => [item.label, item.key, item.icon]), [
    ["Home", "home", "home"],
    ["Discover", "people", "search"],
    ["Spotlight", "connect", "connect"],
    ["More", "more", "more"],
  ]);
  const source = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const bar = source.slice(source.indexOf('className="tizibane-mobile-bar"'), source.indexOf('id="tizibane-more-destinations"'));
  assert.match(bar, /tizibane-mobile-more-trigger/);
  assert.match(bar, /aria-controls="tizibane-more-destinations"/);
  assert.doesNotMatch(bar, /Create|Profile|Activity menu|Spotlight menu/);
  assert.doesNotMatch(source.slice(source.indexOf("<header"), source.indexOf("</header>")), /tizibane-shell-more/);
  assert.match(source, /href="\/home#post-body" className="tizibane-create-post"/);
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
    assert.ok(configuredKeys.has(key) || ["activity", "connect", "blocked", "messages", "notifications", "settings", "profile"].includes(key), "Unconfigured active key: " + key);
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

test("desktop shell keeps account destinations without the stray sidebar profile panels", () => {
  const source = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const css = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  assert.ok(source.includes('className="tizibane-shell-topbar"'));
  assert.ok(source.includes('className="tizibane-sidebar"'));
  assert.ok(source.includes('className="tizibane-nav-groups"'));
  assert.ok(source.includes('className="tizibane-create-post"'));
  assert.doesNotMatch(source, /tizibane-sidebar-profile|tizibane-profile-destination|tizibane-profile-menu/);
  assert.ok(source.includes('href="/home/profile"'));
  assert.ok(source.includes('className="tizibane-mobile-account-group"'));
  assert.ok(source.includes('className="tizibane-account-menu-signout"'));
  assert.ok(source.includes("toggleTheme"));
  assert.ok(css.includes(".tizibane-shell-search"));
  assert.doesNotMatch(css, /tizibane-sidebar-profile|tizibane-profile-destination|tizibane-profile-menu/);
});
test("dropdowns layer above content and remain scrollable on small screens", () => {
  const css = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  assert.match(css, /z-index:\s*5000 !important/);
  assert.match(css, /overflow:\s*visible/);
  assert.doesNotMatch(css, /tizibane-sidebar-profile|tizibane-profile-destination|tizibane-profile-menu/);
  assert.match(css, /\.tizibane-mobile-more-panel\s*\{[\s\S]*?overflow-y:\s*auto/);
});
test("the More and nested mobile navigation menus dismiss accessibly and restore focus", () => {
  const source = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  assert.doesNotMatch(source, /profileOpen|profileTriggerRef|tizibane-profile-menu/);
  assert.match(source, /aria-expanded=\{moreOpen\}/);
  assert.match(source, /document\.addEventListener\("keydown", handleKeyDown\)/);
  assert.match(source, /document\.addEventListener\("pointerdown", handlePointerDown\)/);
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
  const groupPage = readFileSync(resolve(root, "src/app/home/groups/[id]/page.tsx"), "utf8");
  const dashboard = readFileSync(resolve(root, "src/app/home/page.tsx"), "utf8");
  assert.equal(funzone?.label, "FUNZONE");
  assert.equal(funzone?.href, "/home/events");
  assert.match(page, /<h1[^>]*>FUNZONE<\/h1>/);
  assert.match(page, /Create activity/);
  assert.doesNotMatch(dashboard, /<strong>Activities<\/strong>/, "Overview activity summary must stay removed");
  assert.match(groupPage, /MEMBERS ONLY/);
});

test("Chats back navigation returns to the inbox without auto-selecting the first conversation", () => {
  const source = readFileSync(resolve(root, "src/app/home/messages/page.tsx"), "utf8");
  assert.match(source, /const requestedId = params\.conversation;/);
  assert.match(source, /const activeConversation = requestedId \? conversations\.find\(\(item\) => item\.id === requestedId\) \?\? null : null;/);
  assert.match(source, /<Link href="\/home\/messages" className="messages-back-to-chats" aria-label="Back to chats">/);
  assert.match(source, /href=\{"\/home\/messages\?conversation=" \+ conversation\.id\}/);
  assert.doesNotMatch(source, /conversations\.find\(\(item\) => item\.id === requestedId\) \?\? conversations\[0\]/);
});
