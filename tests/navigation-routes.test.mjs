import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  mobileNavigationItems,
  primaryNavigationItems,
  secondaryNavigationItems,
} from "../src/components/navigation-items.ts";

const root = process.cwd();
const allItems = [...primaryNavigationItems, ...secondaryNavigationItems];

function collectPageFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = resolve(directory, entry.name);
    if (entry.isDirectory()) return collectPageFiles(fullPath);
    return entry.isFile() && entry.name === "page.tsx" ? [fullPath] : [];
  });
}

test("all navigation destinations have unique keys and URLs", () => {
  assert.equal(new Set(allItems.map((item) => item.key)).size, allItems.length);
  assert.equal(new Set(allItems.map((item) => item.href)).size, allItems.length);
  assert.equal(allItems.length, 14);
});

test("every navigation destination resolves to an existing Next.js page", () => {
  for (const item of allItems) {
    const pagePath = resolve(root, "src/app", item.href.slice(1), "page.tsx");
    assert.ok(existsSync(pagePath), `Missing page for ${item.key}: ${pagePath}`);
  }
});

test("primary navigation prioritises core features and nests secondary destinations", () => {
  assert.deepEqual(primaryNavigationItems.map((item) => item.key), [\n    "home", "profile", "people", "messages", "groups", "stories", "notifications",\n  ]);
  assert.deepEqual(secondaryNavigationItems.map((item) => item.key), [\n    "connect", "announcements", "activity", "events", "premium", "blocked", "settings",\n  ]);
});

test("mobile navigation contains the original five primary destinations", () => {
  assert.deepEqual(mobileNavigationItems.map((item) => item.key), [
    "home", "profile", "people", "messages", "groups",
  ]);
});

test("every page active key is represented in the shared navigation config", () => {
  const configuredKeys = new Set(allItems.map((item) => item.key));
  const pageFiles = collectPageFiles(resolve(root, "src/app/home"));
  const activeKeys = new Set();

  for (const pageFile of pageFiles) {
    const source = readFileSync(pageFile, "utf8");
    for (const match of source.matchAll(/<CommunityNavigation\s+active=["']([^"']+)["']/g)) {
      activeKeys.add(match[1]);
    }
  }

  assert.ok(activeKeys.size > 0, "No literal CommunityNavigation active keys were found");
  for (const key of activeKeys) assert.ok(configuredKeys.has(key), `Unconfigured active key: ${key}`);
});

test("desktop navigation keeps its rails and both rails share identical button markup and states", () => {
  const navigationSource = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const navigationCss = readFileSync(resolve(root, "src/components/community-navigation.module.css"), "utf8");
  const controls = readFileSync(resolve(root, "src/components/app-page-controls.tsx"), "utf8");

  assert.ok(navigationCss.includes(".secondaryRail"));
  assert.ok(navigationSource.includes("className={styles.desktopMoreTrigger}"));
  assert.ok(navigationCss.includes("display: none !important;"));
  assert.ok(navigationSource.includes("className={styles.mobileMorePanel}"));
  assert.ok(navigationSource.includes('<nav className={styles.secondaryRail} aria-label="More community destinations">'));
  assert.ok(navigationSource.includes('<div className={styles.primaryNav}>'));
  assert.ok(navigationSource.includes("className={styles.primaryLink}"));
  assert.doesNotMatch(navigationCss, /secondaryLink|secondaryIcon|secondaryLabel|railDivider/);
  assert.doesNotMatch(navigationCss, /top:\s*78px|margin-top:\s*78px/);
  assert.match(navigationCss, /\.secondaryRail\s*\{[\s\S]*?position:\s*sticky;[\s\S]*?top:\s*0;/);
  assert.match(navigationCss, /\.secondaryRail\s*\{[\s\S]*?height:\s*100dvh;[\s\S]*?margin-top:\s*0;/);
  assert.match(navigationCss, /\.secondaryRail \.utilityTopLink\s*\{[\s\S]*?margin-top:\s*auto;/);
  assert.ok(!navigationSource.includes("className={styles.secondaryLink}"));
  assert.ok(navigationSource.includes('secondaryItems.filter((item) => item.key !== "settings").map'));
  assert.ok(navigationSource.includes("<AppPageControls />"));
  assert.ok(!controls.includes('<nav className={styles.secondaryRail}'));
  assert.ok(navigationSource.includes('<span className={styles.iconContainer}><NavigationIcon name={item.key} /></span>'));
  assert.ok(navigationSource.includes('<span className={styles.primaryLabel}>{item.label}</span>'));
  assert.ok(controls.includes("styles.primaryLink"));
  assert.ok(controls.includes("styles.utilityTopLink"));
  assert.ok(controls.includes('<span className={styles.iconContainer}><NavigationIcon name="top" /></span>'));
  assert.ok(controls.includes('<span className={styles.primaryLabel}>Top</span>'));
  assert.ok(navigationCss.includes(".primaryLink:hover,.primaryLink:focus-visible {"));
  assert.ok(navigationCss.includes('.primaryLink[aria-current="page"]'));
  assert.ok(navigationCss.includes("border-color: var(--tizibane-nav-active-border);"));
  assert.ok(navigationCss.includes("background: var(--tizibane-nav-active);"));
  assert.ok(navigationCss.includes("color: var(--tizibane-nav-active-text);"));
  assert.ok(navigationCss.includes(':global(html[data-theme="dark"]) .primaryLink:hover'));
  assert.ok(navigationCss.includes(':global(html[data-theme="dark"]) .primaryLink[aria-current="page"]'));
  assert.ok(navigationCss.includes("grid-template-columns: 232px minmax(0, 1fr) 232px;"));
  assert.ok(navigationCss.includes("padding: 22px 14px 18px;"));
  assert.ok(navigationCss.includes("justify-content: space-evenly;"));
  assert.ok(navigationCss.includes("gap: 8px;"));
});

test("Messages and Notifications have one clear destination control each", () => {
  const navigationSource = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const homeSource = readFileSync(resolve(root, "src/app/home/page.tsx"), "utf8");
  const homeLayout = readFileSync(resolve(root, "src/app/home/layout.tsx"), "utf8");

  assert.match(navigationSource, /const primaryItems = primaryNavigationItems;/);
  assert.match(navigationSource, /const mobileOverflowItems = primaryItems\\.slice\\(mobileItems\\.length\\)/);
  assert.ok(primaryNavigationItems.some((item) => item.key === "notifications"));
  assert.doesNotMatch(homeSource, /href="\/home\/(messages|notifications|profile)"/);
  assert.match(homeLayout, /<NotificationBell userId=\{user\?\.id \?\? ""\} \/>/);
});

test("page-level shortcuts do not repeat primary destinations", () => {
  const home = readFileSync(resolve(root, "src/app/home/page.tsx"), "utf8");
  const messages = readFileSync(resolve(root, "src/app/home/messages/page.tsx"), "utf8");
  const profile = readFileSync(resolve(root, "src/app/home/profile/page.tsx"), "utf8");
  const groups = readFileSync(resolve(root, "src/app/home/groups/page.tsx"), "utf8");

  assert.doesNotMatch(home, /View your profile|reference-community-cta|href="\/home\/(messages|notifications)"/);
  assert.equal((messages.match(/href="\/home\/people"/g) || []).length, 1);
  assert.doesNotMatch(messages, /messages-new-button|Find people <span|messages-open-full/);
  assert.doesNotMatch(profile, /className="btn">Cancel<\/Link>/);
  assert.doesNotMatch(groups, /Open group →/);
});

test("floating page utility is Top only; contextual page back links remain", () => {
  const controls = readFileSync(resolve(root, "src/components/app-page-controls.tsx"), "utf8");
  assert.doesNotMatch(controls, /useRouter|goBack|Back to previous page|utilityLabel}>Back/);
  assert.match(controls, /aria-label="Back to top"/);
  assert.match(controls, /if \(!showTop\) return null/);
});

test("mobile navigation keeps five destinations plus the More control with safe-area clearance", () => {
  const navigationCss = readFileSync(resolve(root, "src/components/community-navigation.module.css"), "utf8");
  const navigationSource = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const referenceCss = readFileSync(resolve(root, "src/app/reference-social-gui.css"), "utf8");

  assert.match(navigationCss, /grid-template-columns:\s*repeat\(6, minmax\(0, 1fr\)\)/);
  assert.match(navigationCss, /\.mobileLabel\s*\{\s*display:\s*none !important;\s*\}/);
  assert.match(navigationCss, /inset:\s*auto 0 max\(40px, env\(safe-area-inset-bottom,0px\)\)/);
  assert.match(navigationCss, /\.secondaryRail\s*\{\s*display:\s*none;\s*\}/);
  assert.match(navigationCss, /\.sidebarActions\s*\{\s*display:\s*none;\s*\}/);
  assert.match(navigationCss, /\.mobileLink:active,[\s\S]*?\.moreTrigger:active\s*\{[^}]*translateY\(1px\)/s);
  assert.match(navigationCss, /\.mobileLink\[aria-current="page"\],[\s\S]*?linear-gradient\(180deg, #765396 0%, #563477 100%\)/s);
  assert.doesNotMatch(navigationCss, /\.secondaryRail\s*\{\s*position:\s*fixed;/);
  assert.match(navigationCss, /\.secondaryRail\s*\{[\s\S]*?position:\s*sticky;[\s\S]*?grid-column:\s*3;/);
  assert.doesNotMatch(navigationCss, /:global\(\.app-layout\):has\(\.reference-right-rail\) > \.secondaryRail\s*\{\s*display:\s*none/);
  assert.match(referenceCss, /@media\s*\(max-width:\s*820px\)[\s\S]*?body \.app-layout:has\(\.reference-right-rail\) > aside\[aria-label="TIZIBANE navigation"\]\s*\{[^}]*z-index:\s*1200;/s);

  const mobileStart = navigationSource.indexOf('<nav className={styles.mobileBar}');
  const mobileEnd = navigationSource.indexOf("</nav>", mobileStart);
  const mobileBar = navigationSource.slice(mobileStart, mobileEnd);
  assert.match(mobileBar, /<button[\s\S]*?styles\.moreTrigger[\s\S]*?More/);
  assert.match(mobileBar, /mobileItems\.map\(/);
  assert.equal(mobileNavigationItems.length, 5);
});

test("landscape phone navigation keeps the foreground stacking level", () => {
  const referenceCss = readFileSync(resolve(root, "src/app/reference-social-gui.css"), "utf8");
  const rule = referenceCss.match(
    /@media\s*\(orientation:\s*landscape\)[\s\S]*?body \.app-layout:has\(\.reference-right-rail\) > aside\[aria-label="TIZIBANE navigation"\]\s*\{([^}]*)\}/,
  );
  assert.ok(rule, "Landscape phone navigation rule must exist");
  assert.match(rule[1], /z-index:\s*1200;/);
  assert.doesNotMatch(rule[1], /z-index:\s*100;/);
});

test("More tray restores focus to its actual opener and dismisses on Escape or outside tap", () => {
  const navigationSource = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");

  assert.match(navigationSource, /const moreTriggerRef = useRef<HTMLButtonElement>\(null\)/);
  assert.match(navigationSource, /moreTriggerRef\.current = event\.currentTarget/);
  assert.match(navigationSource, /opener\.focus\(\)/);
  assert.match(navigationSource, /const desktopMoreTriggerRef = useRef<HTMLButtonElement>\(null\)/);
  assert.match(navigationSource, /const mobileMoreTriggerRef = useRef<HTMLButtonElement>\(null\)/);
  assert.match(navigationSource, /opener\?\.getClientRects\(\)\.length/);
  assert.match(navigationSource, /const visibleFallback = \[\s*mobileMoreTriggerRef\.current,\s*desktopMoreTriggerRef\.current,\s*\]\.find/);
  assert.match(navigationSource, /document\.addEventListener\("keydown", handleKeyDown\)/);
  assert.match(navigationSource, /document\.addEventListener\("pointerdown", handlePointerDown\)/);
  assert.match(navigationSource, /!navigationRef\.current\?\.contains\(event\.target\)/);
});

test("narrow phone navigation allows all six columns to shrink without horizontal overflow", () => {
  const navigationCss = readFileSync(resolve(root, "src/components/community-navigation.module.css"), "utf8");

  assert.match(navigationCss, /@media \(max-width: 360px\)[\s\S]*?\.mobileLink,\s*\.moreTrigger\s*\{[^}]*min-width: 0 !important;/);
  assert.match(navigationCss, /\.mobileBar\s*\{[^}]*grid-template-columns: repeat\(6, minmax\(0, 1fr\)\)/s);
  assert.doesNotMatch(navigationCss, /\.mobileLink\s*\{\s*min-width: 48px !important;/);
});
