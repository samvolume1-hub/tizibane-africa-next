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

test("mobile navigation contains the original five primary destinations", () => {
  assert.equal(mobileNavigationItems.length, 5);
  assert.equal(new Set(mobileNavigationItems.map((item) => item.key)).size, 5);
  const primaryKeys = new Set(primaryNavigationItems.map((item) => item.key));
  for (const item of mobileNavigationItems) assert.ok(primaryKeys.has(item.key));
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


test("original side and bottom navigation controls use compact responsive sizing", () => {
  const navigationCss = readFileSync(
    resolve(root, "src/components/community-navigation.module.css"),
    "utf8",
  );

  assert.match(navigationCss, /--tizibane-nav-target:\s*40px/);
  assert.match(navigationCss, /--tizibane-nav-icon:\s*21px/);
  assert.match(navigationCss, /\.secondaryLink\s*\{[^}]*min-height:\s*34px/s);
  const finalPhoneOverrides = navigationCss.slice(
    navigationCss.lastIndexOf("/* Phones use the dedicated bottom bar"),
  );
  assert.match(navigationCss.slice(navigationCss.lastIndexOf("/* Mobile navigation resculpt")), /\.sidebar\s*\{[^}]*height:\s*calc\(64px \+ env\(safe-area-inset-bottom, 0px\)\) !important;[^}]*padding:\s*7px 12px/s);
  assert.match(navigationCss.slice(navigationCss.lastIndexOf("/* Mobile navigation resculpt")), /:global\(\.app-layout\):has\(> \.sidebar\)[\s\S]*?padding-bottom:\s*calc\(64px \+ env\(safe-area-inset-bottom, 0px\) \+ 20px\) !important/);
  assert.match(navigationCss, /\.mobileLink,\s*\.moreTrigger\s*\{[^}]*min-height:\s*46px/s);
  assert.match(navigationCss, /\.mobileMorePanel\s*\{[^}]*overflow-y:\s*auto/s);
  assert.match(navigationCss, /\.mobileMorePanel \.moreLink,[\s\S]*?min-height:\s*44px !important/);
  assert.match(navigationCss, /padding-bottom:\s*calc\(72px \+ env\(safe-area-inset-bottom,0px\)\)/);
});


test("original mobile navigation controls have raised, pressed and selected visual states", () => {
  const navigationCss = readFileSync(
    resolve(root, "src/components/community-navigation.module.css"),
    "utf8",
  );

  assert.match(navigationCss, /\.mobileLink,\s*\.moreTrigger\s*\{[^}]*linear-gradient\(180deg, #fff 0%, #f7f3fa 100%\)/s);
  assert.match(navigationCss, /\.mobileLink:active,\s*\.moreTrigger:active\s*\{[^}]*translateY\(1px\)/s);
  assert.match(navigationCss, /\.mobileLink\[aria-current="page"\],[\s\S]*?linear-gradient\(180deg, #765396 0%, #563477 100%\)/);
  assert.match(navigationCss, /html\[data-theme="dark"\].*\.mobileLink,[\s\S]*?linear-gradient\(180deg, #3a2947 0%, #2b1d37 100%\)/);
});


test("narrow mobile navigation preserves 44px touch widths and selected More elevation", () => {
  const navigationCss = readFileSync(
    resolve(root, "src/components/community-navigation.module.css"),
    "utf8",
  );

  assert.match(navigationCss, /@media \(max-width:\s*360px\)[\s\S]*?\.mobileLink,\s*\.moreTrigger\s*\{[^}]*min-width:\s*44px/s);
  assert.match(navigationCss, /\.mobileMorePanel \.moreLink\[aria-current="page"\]\s*\{[^}]*box-shadow:[\s\S]*?!important/s);
  assert.match(navigationCss, /html\[data-theme="dark"\]\) \.mobileMorePanel \.moreLink\[aria-current="page"\]/);
});


test("More-panel selected states remain selected on hover and focus in both themes", () => {
  const navigationCss = readFileSync(
    resolve(root, "src/components/community-navigation.module.css"),
    "utf8",
  );

  assert.match(navigationCss, /\.mobileMorePanel \.moreLink\[aria-current="page"\]:is\(:hover, :focus-visible\)[\s\S]*?background: linear-gradient\(180deg, #8a5bab 0%, #674080 100%\) !important/);
  assert.match(navigationCss, /html\[data-theme="dark"\]\) \.mobileMorePanel \.moreLink\[aria-current="page"\],[\s\S]*?linear-gradient\(180deg, #805b9e 0%, #5b3b76 100%\) !important/);
  assert.match(navigationCss, /html\[data-theme="dark"\]\) \.mobileMorePanel \.moreLink \{[\s\S]*?background: linear-gradient\(180deg, #3b2948 0%, #2d1e39 100%\) !important/);
});

test("navigation has no redundant More button or overflow panel", () => {
  const navigationSource = readFileSync(
    resolve(root, "src/components/community-navigation.tsx"),
    "utf8",
  );
  assert.doesNotMatch(navigationSource, /desktopMoreTrigger|mobileMorePanel|tizibane-more-destinations|More destinations/);
  assert.match(navigationSource, /secondarySidebarNav/);
  assert.match(navigationSource, /secondaryItems\.filter\(\(item\) => item\.key !== "settings"\)/);
});

test("Messages and Notifications have one global navigation entry each", () => {
  const navigationSource = readFileSync(
    resolve(root, "src/components/community-navigation.tsx"),
    "utf8",
  );
  const homeSource = readFileSync(resolve(root, "src/app/home/page.tsx"), "utf8");
  const homeLayout = readFileSync(resolve(root, "src/app/home/layout.tsx"), "utf8");
  const pageControls = readFileSync(resolve(root, "src/components/app-page-controls.tsx"), "utf8");

  assert.match(navigationSource, /primaryNavigationItems\.filter\(\(item\) => item\.key !== "notifications"\)/);
  assert.doesNotMatch(homeSource, /href="\/home\/(messages|notifications|profile)"/);
  assert.match(homeLayout, /<NotificationBell userId=\{user\?\.id \?\? ""\} \/>/);
  assert.doesNotMatch(pageControls, /secondaryNavigationItems|railItems/);
});

test("mobile bottom navigation is compact and layered above page content", () => {
  const navigationCss = readFileSync(
    resolve(root, "src/components/community-navigation.module.css"),
    "utf8",
  );
  const referenceCss = readFileSync(
    resolve(root, "src/app/reference-social-gui.css"),
    "utf8",
  );

  assert.match(navigationCss, /\.sidebar\s*\{[^}]*position:\s*fixed;[^}]*z-index:\s*1200;/s);
  assert.match(navigationCss, /\.mobileBar\s*\{[^}]*position:\s*relative;[^}]*z-index:\s*1;/s);
  assert.match(navigationCss, /\.mobileLink,\.moreTrigger\s*\{[^}]*position:\s*relative;[^}]*z-index:\s*2;/s);
  const finalPhoneOverrides = navigationCss.slice(
    navigationCss.lastIndexOf("/* Phones use the dedicated bottom bar"),
  );
  assert.match(finalPhoneOverrides, /\.sidebar\s*\{[^}]*height:\s*64px !important;[^}]*padding:\s*5px 7px !important;/s);
  assert.match(finalPhoneOverrides, /:global\(\.app-layout\):has\(> \.sidebar\)[\s\S]*?padding-bottom:\s*calc\(64px \+ max\(40px, env\(safe-area-inset-bottom, 0px\)\) \+ 16px\) !important/);
  assert.match(navigationCss, /\.mobileLink,\.moreTrigger\s*\{[^}]*min-height:\s*46px/s);
  assert.match(navigationCss, /\.mobileIcon\s*\{\s*width:\s*23px;\s*height:\s*23px;/);
  assert.match(navigationCss, /\.mobileMorePanel\s*\{[^}]*z-index:\s*1010;/s);
  assert.match(navigationCss, /@media\s*\(max-width:\s*820px\)[\s\S]*?\.mobileMorePanel\s*\{[^}]*position:\s*absolute;[^}]*bottom:\s*calc\(100% \+ 14px\)/s);
  assert.match(referenceCss, /@media\s*\(max-width:\s*820px\)[\s\S]*?body \.app-layout:has\(\.reference-right-rail\) > aside\[aria-label="TIZIBANE navigation"\]\s*\{[^}]*z-index:\s*1200;/s);
});


test("phone navigation clears Android system bars even when safe-area inset is zero", () => {
  const navigationCss = readFileSync(
    resolve(root, "src/components/community-navigation.module.css"),
    "utf8",
  );
  const referenceCss = readFileSync(
    resolve(root, "src/app/reference-social-gui.css"),
    "utf8",
  );

  assert.match(navigationCss, /inset:\s*auto 0 max\(40px, env\(safe-area-inset-bottom,0px\)\)/);
  assert.match(navigationCss, /padding-bottom:\s*calc\(64px \+ max\(40px, env\(safe-area-inset-bottom,0px\)\) \+ 16px\)/);
  assert.match(referenceCss, /inset:\s*auto 0 max\(40px, env\(safe-area-inset-bottom, 0px\)\)/);
  assert.match(referenceCss, /height:\s*64px;[\s\S]*?padding:\s*4px 8px;/);
});

test("mobile hides fixed desktop secondary rail and its floating Back/Top controls", () => {
  const navigationCss = readFileSync(
    resolve(root, "src/components/community-navigation.module.css"),
    "utf8",
  );
  assert.match(navigationCss, /@media \(max-width:\s*820px\)[\s\S]*?\.secondaryRail\s*\{\s*display:\s*none !important;\s*\}/);
  assert.match(navigationCss, /\.mobileMorePanel\s*\{[\s\S]*?bottom:\s*calc\(100% \+ 14px\) !important/);
});

test("landscape phone navigation keeps the foreground stacking level", () => {
  const referenceCss = readFileSync(
    resolve(root, "src/app/reference-social-gui.css"),
    "utf8",
  );
  const landscapeNavigationRule = referenceCss.match(
    /@media\s*\(orientation:\s*landscape\)[\s\S]*?body \.app-layout:has\(\.reference-right-rail\) > aside\[aria-label="TIZIBANE navigation"\]\s*\{([^}]*)\}/,
  );
  assert.ok(landscapeNavigationRule, "Landscape phone navigation rule must exist");
  assert.match(landscapeNavigationRule[1], /z-index:\s*1200;/);
  assert.doesNotMatch(landscapeNavigationRule[1], /z-index:\s*100;/);
});


test("phone navigation is icon-only with five evenly distributed controls and safe-area clearance", () => {
  const navigationCss = readFileSync(
    resolve(root, "src/components/community-navigation.module.css"),
    "utf8",
  );
  const resculpt = navigationCss.slice(navigationCss.lastIndexOf("/* Mobile navigation resculpt"));
  assert.match(resculpt, /grid-template-columns:\s*repeat\(5, minmax\(0, 1fr\)\)/);
  assert.match(resculpt, /\.mobileLabel\s*\{\s*display:\s*none !important;\s*\}/);
  assert.match(resculpt, /min-height:\s*48px !important/);
  assert.match(resculpt, /height:\s*calc\(64px \+ env\(safe-area-inset-bottom, 0px\)\) !important/);
  assert.ok(resculpt.includes(".mobileMorePanel {\n    display: none !important;"), "The tablet overflow panel must be suppressed at phone widths");
  assert.doesNotMatch(resculpt, /\.mobileLink,\s*\.moreTrigger/);
  assert.equal(mobileNavigationItems.length, 5);
  assert.deepEqual(mobileNavigationItems.map((item) => item.key), ["home", "profile", "people", "messages", "groups"]);
  const navigationSource = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const mobileStart = navigationSource.indexOf('<nav className={styles.mobileBar}');
  const mobileEnd = navigationSource.indexOf("</nav>", mobileStart);
  const mobileBar = navigationSource.slice(mobileStart, mobileEnd);
  assert.doesNotMatch(mobileBar, /<button|More destinations/);
});


test("page-level navigation shortcuts do not repeat primary destinations", () => {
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


test("page-level back links are the only Back controls; floating utility is Top only", () => {
  const controls = readFileSync(resolve(root, "src/components/app-page-controls.tsx"), "utf8");
  assert.doesNotMatch(controls, /useRouter|goBack|Back to previous page|utilityLabel}>Back/);
  assert.match(controls, /aria-label="Back to top"/);
  assert.match(controls, /if \(!showTop\) return null/);
});
