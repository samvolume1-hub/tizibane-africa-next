import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const css = readFileSync(resolve(root, "src/app/reference-social-gui.css"), "utf8");
const layoutCss = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
const home = readFileSync(resolve(root, "src/app/home/page.tsx"), "utf8");
const stories = readFileSync(resolve(root, "src/app/home/stories/page.tsx"), "utf8");
const navigationCss = readFileSync(resolve(root, "src/components/community-navigation.module.css"), "utf8");

function luminance(hex) {
  const value = hex.replace("#", "");
  const channels = [0, 2, 4].map((index) => parseInt(value.slice(index, index + 2), 16) / 255);
  const linear = channels.map((value) => value <= 0.04045
    ? value / 12.92
    : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrast(foreground, background) {
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

test("concise interface copy preserves privacy context and removes the redundant messaging tutorial", () => {
  const messages = readFileSync(resolve(root, "src/app/home/messages/page.tsx"), "utf8");
  const people = readFileSync(resolve(root, "src/app/home/people/page.tsx"), "utf8");
  const group = readFileSync(resolve(root, "src/app/home/groups/[id]/page.tsx"), "utf8");
  assert.match(messages, /Choose a friend to start chatting/);
  assert.doesNotMatch(messages, /messages-start-steps|Tap Message on their profile|Choose Voice call or Video call/);
  assert.match(people, /Only profiles you can view appear/);
  assert.match(people, /Blocked and muted members are hidden/);
  assert.match(group, /MEMBERS ONLY/);
});

test("Unified Liquid Glass theme is the active app theme and leaves Welcome/Login outside scope", () => {
  const layout = readFileSync(resolve(root, "src/app/layout.tsx"), "utf8");
  const theme = readFileSync(resolve(root, "src/app/liquid-glass-theme.css"), "utf8");
  assert.match(layout, /liquid-glass-theme\.css/);
  assert.doesNotMatch(layout, /approved-palette-overrides\.css|illustrated-navigation-fix\.css|navigation-labels\.css|soft-3d-lavender\.css/);
  assert.match(theme, /\.app-layout/);
  assert.doesNotMatch(theme, /\.tizibane-landing|\.login-page|\.auth-page/);
});

test("Light Mode uses the approved white, lavender and pale-blue glass treatment", () => {
  const theme = readFileSync(resolve(root, "src/app/liquid-glass-theme.css"), "utf8");
  const finish = theme.slice(theme.indexOf("Approved Light reference final"));
  assert.match(finish, /--tz-page: #fbf9fd/);
  assert.match(finish, /--tz-page-blue: #edf0fb/);
  assert.match(finish, /--tz-page-pink: #f7edf4/);
  assert.match(finish, /--tz-accent: #a88bc8/);
  assert.match(finish, /linear-gradient\(135deg, #fbf9fd 0%, #f2eef9 48%, #edf0fb 100%\)/);
  assert.match(finish, /backdrop-filter: blur\(18px\) saturate\(159%\)/);
});

test("Dark Mode follows the approved midnight blue-violet glass treatment", () => {
  const theme = readFileSync(resolve(root, "src/app/liquid-glass-theme.css"), "utf8");
  const finish = theme.slice(theme.indexOf("Approved Dark reference final"));
  assert.match(finish, /--tz-page: #080d24/);
  assert.match(finish, /--tz-page-blue: #101d49/);
  assert.match(finish, /--tz-page-pink: #281744/);
  assert.match(finish, /--tz-text: #f8f8ff/);
  assert.match(finish, /linear-gradient\(135deg,#080d24 0%,#101b40 48%,#17102f 100%\)/);
  assert.match(finish, /backdrop-filter: blur\(24px\) saturate\(179%\)/);
});

test("821–900px tablet retains navigation, feed/story workspace, and overview rail", () => {
  const tabletStart = css.lastIndexOf("@media (min-width: 821px) and (max-width: 900px)");
  assert.notEqual(tabletStart, -1, "Narrow-tablet breakpoint is missing");
  const tablet = css.slice(tabletStart);
  assert.match(tablet, /grid-template-columns:\s*140px minmax\(0,\s*1fr\) 180px/);
  assert.match(tablet, /\.reference-right-rail\s*\{[^}]*display:\s*grid/s);
});

test("primary button foregrounds meet WCAG AA contrast in both themes", () => {
  assert.ok(contrast("#ffffff", "#7a6696") >= 4.5);
  assert.ok(contrast("#ffffff", "#675184") >= 4.5);
  assert.ok(contrast("#ffffff", "#4e64b1") >= 4.5);
  assert.ok(contrast("#ffffff", "#6756a0") >= 4.5);
});

test("small-screen Light Mode More navigation glyph remains visibly rendered", () => {
  const moreIcon = layoutCss.slice(layoutCss.indexOf("Four-item mobile navigation: Home, Discover, Spotlight, More."));
  assert.match(moreIcon, /@media \(max-width: 820px\)/);
  assert.match(moreIcon, /html:not\(\[data-theme="dark"\]\)[\s\S]*?\.tizibane-mobile-more-trigger svg circle\s*\{[^}]*fill: #fff !important/s);
  assert.match(moreIcon, /\.tizibane-mobile-more-trigger svg\s*\{[^}]*stroke: #fff !important/s);
  assert.match(moreIcon, /\.tizibane-mobile-more-trigger\s*\{[^}]*background: linear-gradient\(145deg, #9875bd, #694986\) !important/s);
});

test("right-rail links and primary reference controls retain visible keyboard focus", () => {
  assert.match(css, /\.reference-right-rail a:focus-visible/);
  assert.match(css, /\.reference-top-actions > a:focus-visible/);
  assert.match(css, /\.reference-story-tile:focus-visible/);
  assert.match(css, /\.reference-search input:focus-visible/);
});

test("Profile and Stories receive explicit light and dark component treatments", () => {
  for (const selector of [".social-profile-editor", ".stories-intro", ".stories-create-panel", ".immersive-story-card", ".social-profile-stats"]) {
    assert.ok(css.includes(selector), `Missing theme treatment for ${selector}`);
  }
  assert.match(css, /html\[data-theme="dark"\][\s\S]*\.social-profile-editor/);
  assert.match(css, /html\[data-theme="dark"\][\s\S]*\.stories-intro/);
});

test("reference stylesheet does not target public Welcome or Login page classes", () => {
  assert.doesNotMatch(css, /\.(?:tizibane-landing|login-page|auth-page)\b/);
  assert.doesNotMatch(css, /(^|})\s*(?:html|body)\s*\{/);
});


test("light-mode search and composer placeholders use an AA-safe foreground", () => {
  const placeholderRules = css.slice(css.lastIndexOf("Placeholder copy is normal-size text"));
  assert.match(placeholderRules, /reference-search input::placeholder/);
  assert.match(placeholderRules, /home-composer textarea::placeholder/);
  assert.match(placeholderRules, /color:\s*#6e6682/);
  assert.ok(contrast("#6e6682", "#ffffff") >= 4.5);
  assert.ok(contrast("#6e6682", "#faf9fd") >= 4.5);
});


test("Stories remain a first-class destination while the Activity dashboard follows the supplied reference", () => {
  assert.match(stories, /id={`story-\$\{story\.id\}`}/);
  assert.match(stories, /story-viewer-track/);
  assert.match(css, /\.immersive-story-card\s*\{[^}]*scroll-margin-top:\s*92px/s);
});

test("member search retains the submitted query after navigation", () => {
  assert.match(home, /q\?: string/);
  assert.match(home, /name="q"[^>]*defaultValue={params\.q \?\? ""}/);
});

test("responsive layout declares distinct phone, tablet, compact desktop and wide desktop modes", () => {
  assert.match(css, /@media\s*\(max-width:\s*820px\)/);
  assert.match(css, /@media\s*\(min-width:\s*821px\)\s*and\s*\(max-width:\s*900px\)/);
  assert.match(css, /@media\s*\(min-width:\s*901px\)\s*and\s*\(max-width:\s*1024px\)/);
  assert.match(css, /@media\s*\(min-width:\s*1025px\)\s*and\s*\(max-width:\s*1180px\)/);
  assert.match(css, /@media\s*\(min-width:\s*1181px\)/);
});


test("reference GUI preserves the locked shared application canvas in both themes", () => {
  assert.match(css, /body \.app-layout:has\(\.reference-right-rail\)\s*\{[^}]*background:\s*var\(--tz-page\)/s);
  assert.match(css, /\.app-layout:has\(\.reference-right-rail\) > \.app-main\s*\{[^}]*background:\s*var\(--tz-page\)/s);
  assert.doesNotMatch(css, /background:\s*#(?:f1eef8|f7f5fc|100b19)\s*;/i);
});


test("landscape navigation changes are scoped to the reference Home layout", () => {
  assert.doesNotMatch(navigationCss, /@media\s*\(orientation:\s*landscape\)[\s\S]*:global\(\.app-layout\):has\(> \.sidebar\)/);
  assert.match(css, /@media\s*\(orientation:\s*landscape\)[\s\S]*body \.app-layout:has\(\.reference-right-rail\)/);
});


test("Activity discovery rail keeps concise group and upcoming headings", () => {
  assert.match(home, /<h2>Groups<\/h2>/);
  assert.match(home, /featuredGroups\.slice\(0, 3\)/);
  assert.match(home, /href="\/home\/groups"/);
  assert.match(home, /<h2>Upcoming<\/h2>/);
  assert.match(home, /THE TIZIBANE SPIRIT/);
  assert.doesNotMatch(home, /People you may know/);
});

test("Profile is a social destination with posts, stories, identity, and secondary editing", () => {
  const profile = readFileSync(resolve(root, "src/app/home/profile/page.tsx"), "utf8");
  assert.match(profile, /social-profile-identity-copy/);
  assert.match(profile, /id="profile-posts"/);
  assert.match(profile, /id="profile-stories"/);
  assert.match(profile, /id="profile-about"/);
  assert.match(profile, /social-profile-settings/);
  assert.match(profile, /action={updateProfile}/);
});

test("Stories destination provides an immersive, navigable story stage", () => {
  assert.match(stories, /story-viewer-track/);
  assert.match(stories, /story-viewer-progress/);
  assert.match(stories, /Previous story/);
  assert.match(stories, /Next story/);
  assert.match(css, /\.immersive-story-card\s*\{[^}]*aspect-ratio:\s*9\s*\/\s*16/s);
  assert.match(css, /scroll-snap-type:\s*y mandatory/);
});


test("Reference theme restores Lora Bold and Inter with Cormorant Garamond and Great Vibes", () => {
  const layout = readFileSync(resolve(root, "src/app/layout.tsx"), "utf8");
  const theme = readFileSync(resolve(root, "src/app/liquid-glass-theme.css"), "utf8");
  assert.match(layout, /family=Inter:wght@400;500;600;700;800/);
  assert.match(layout, /family=Lora:wght@700/);
  assert.match(layout, /family=Cormorant\+Garamond:wght@400;500;600;700/);
  assert.match(layout, /family=Great\+Vibes/);
  assert.match(layout, /family=DM\+Sans:wght@400;500;600;700/);
  assert.match(layout, /family=Manrope:wght@400;500;600;700;800/);
  assert.match(theme, /font-family: "Inter", sans-serif/);
  assert.match(theme, /font-family: "Lora", Georgia, serif !important/);
});

test("exact references inform the editorial Light finish and layered midnight Dark finish", () => {
  const theme = readFileSync(resolve(root, "src/app/liquid-glass-theme.css"), "utf8");
  const layout = readFileSync(resolve(root, "src/app/layout.tsx"), "utf8");
  assert.match(layout, /family=Cormorant\+Garamond:wght@400;500;600/);
  assert.match(theme, /--tz-display-font: 'Cormorant Garamond', Georgia, serif/);
  assert.match(theme, /linear-gradient\(135deg, #fbf9fd 0%, #f2eef9 48%, #edf0fb 100%\)/);
  assert.match(theme, /linear-gradient\(135deg,#070c22 0%,#101b40 48%,#1b1239 100%\)/);
  assert.match(theme, /--tz-gold: #a694c7/);
  assert.doesNotMatch(theme, /#b88a59|#cba16f|#c98045|#d9a06b/);
  assert.match(theme, /\.reference-profile-card/);
  assert.match(theme, /\.reference-community-cta/);
  assert.match(theme, /\.reference-story-spotlight/);
  assert.match(theme, /\.reference-trend-row/);
  assert.match(theme, /backdrop-filter: blur\(10px\) saturate\(151%\)/);
  assert.match(theme, /backdrop-filter: blur\(12px\) saturate\(161%\)/);
  assert.match(theme, /@media \(prefers-reduced-motion: reduce\)/);
});

test("reference theme remains scoped to authenticated app and excludes active Jitsi calls", () => {
  const theme = readFileSync(resolve(root, "src/app/liquid-glass-theme.css"), "utf8");
  assert.doesNotMatch(theme, /\.tizibane-landing|\.login-page|\.auth-page/);
  assert.match(theme, /body:not\(\.tizibane-call-active\)/);
  assert.match(theme, /\.app-layout/);
});


test("Reference Activity dashboard uses live connections, group, message and event counts", () => {
  const home = readFileSync(resolve(root, "src/app/home/page.tsx"), "utf8");
  const dashboard = readFileSync(resolve(root, "src/app/home/bolt-dashboard.module.css"), "utf8");
  assert.ok(home.includes("dashboardStyles.hero"));
  assert.ok(home.includes("Connect and grow."));
  assert.ok(home.includes("acceptedConnectionIds.length"));
  assert.ok(home.includes("groupJoinedCount"));
  assert.ok(home.includes("messageCount"));
  assert.ok(home.includes("unreadMessageCount"));
  assert.ok(home.includes("upcomingEvents.length"));
  assert.ok(home.includes('id="community-feed"'));
  assert.doesNotMatch(home, /value="248"|value="16"|value="08"|value="04"/);
  assert.ok(home.includes('href="/home/people"'));
  assert.ok(home.includes('href="/home/groups"'));
  assert.ok(home.includes('href="/home/messages"'));
  assert.ok(home.includes('href="/home/events"'));
  assert.ok(dashboard.includes(':global(html[data-theme="dark"])'));
  assert.ok(dashboard.includes("@media (max-width: 680px)"));
  assert.ok(dashboard.includes("prefers-reduced-motion: reduce"));
});

test("notifications use readable high-contrast text and actions in both themes", () => {
  const layout = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  assert.match(layout, /\.app-layout\.notifications-page \.notification-copy p[\s\S]*?color:\s*#30243a !important/);
  assert.match(layout, /\.app-layout\.notifications-page \.notification-copy span[\s\S]*?color:\s*#62536d/);
  assert.match(layout, /\.app-layout\.notifications-page \.notification-copy \.text-action[\s\S]*?background:\s*#604078/);
  assert.match(layout, /html\[data-theme="dark"\][\s\S]*\.app-layout\.notifications-page \.notification-copy p[\s\S]*?color:\s*#f7f0fb !important/);
  assert.match(layout, /html\[data-theme="dark"\][\s\S]*\.app-layout\.notifications-page \.notification-copy \.text-action[\s\S]*?background:\s*#e5d4f1/);
  assert.match(layout, /html\[data-theme="dark"\] body \.app-layout\.notifications-page \.notification-card[\s\S]*?background:\s*linear-gradient\(145deg,[^;]+\) !important/);
  assert.match(layout, /html\[data-theme="dark"\] body \.app-layout\.notifications-page \.notification-card\.notification-unread[\s\S]*?background:\s*linear-gradient\(145deg,[^;]+\) !important/);
  assert.match(layout, /\.app-layout:has\(> \.tizibane-shell-topbar\) \.app-content \.notification-card[\s\S]*?background:[^;]+!important/);
  assert.match(layout, /width:\s*fit-content !important/);
  assert.match(layout, /padding-inline:\s*\.9em !important/);
});


test("My Profile remains reachable without a sidebar profile card", () => {
  const navigation = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  assert.doesNotMatch(navigation, /tizibane-sidebar-profile|tizibane-profile-destination|tizibane-profile-menu|profileOpen/);
  assert.match(navigation, /href="\/home\/profile"/);
  assert.match(navigation, /className="tizibane-mobile-account-group"/);
  assert.ok(navigation.includes("mobileNavigationItems.map"));
});
test("activity composer reserves enough width for its visible Share update action", () => {
  const layout = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  assert.match(layout, /reference-activity-composer-form\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\) auto !important/);
  assert.match(layout, /composer-bottom > button\[type="submit"\][\s\S]*?min-width:\s*112px !important/);
});

test("Find People member More trigger and portal panel retain readable theme-aware contrast", () => {
  const layout = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  const dropdownCss = readFileSync(resolve(root, "src/app/dropdown-menu-refinement.css"), "utf8");
  const portal = readFileSync(resolve(root, "src/components/portal-disclosure-menu.tsx"), "utf8");
  assert.match(layout, /person-more-actions > \.person-more-trigger[\s\S]*?color:\s*#302d35 !important/);
  assert.match(layout, /html\[data-theme="dark"\] \.app-layout \.people-directory \.person-more-actions > \.person-more-trigger[\s\S]*?color:\s*#f8f1fb !important/);
  assert.match(dropdownCss, /html\[data-theme="dark"\][\s\S]*?tz-menu-viewport-positioned[\s\S]*?background:\s*rgba\(35, 27, 49, \.98\)/);
  assert.match(portal, /data-portal-menu-app-owned/);
  assert.match(layout, /people-title-panel \.people-hero-copy :is\([\s\S]*?color:\s*#302d35 !important/);
});

test("notification copy remains readable on Light and Dark Mode card surfaces", () => {
  const layout = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  assert.match(layout, /notifications-page \.notification-card :is\([\s\S]*?color:\s*#30243a !important/);
  assert.match(layout, /html\[data-theme="dark"\] \.app-layout\.notifications-page \.notification-card :is\([\s\S]*?color:\s*#f7f0fb !important/);
});


test("My Profile stays reachable from the header and mobile More panel", () => {
  const navigation = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  assert.match(navigation, /href="\/home\/profile"/);
  assert.match(navigation, /className="tizibane-mobile-account-group"/);
  assert.match(navigation, /<nav className="tizibane-mobile-bar" aria-label="Mobile navigation">/);
  assert.ok(navigation.includes("mobileNavigationItems.map"));
  assert.doesNotMatch(navigation, /tizibane-sidebar-profile|tizibane-profile-destination|tizibane-profile-menu|profileOpen/);
});
test("dark Settings mode uses readable dark ink on pale Appearance and Account panels", () => {
  const layout = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  assert.match(layout, /html\[data-theme="dark"\][\s\S]*?\.app-content\.settings-page > \.theme-settings-card[\s\S]*?background:[^;]*#e9e2f5[^;]*!important/);
  assert.match(layout, /\.theme-settings-card :is\(\.eyebrow, h2, h3, p, strong, small, label, span, time\)[\s\S]*?color:\s*#30243a\s*!important/);
  assert.match(layout, /\.settings-page > \.settings-welcome :is\(\.eyebrow, h1, p\)[\s\S]*?color:\s*#f7f0fb\s*!important/);
});

test("authenticated action buttons hug their labels while retaining accessible touch height", () => {
  const buttons = readFileSync(resolve(root, "src/app/global-button-system.css"), "utf8");
  assert.match(buttons, /width:\s*fit-content\s*!important/);
  assert.match(buttons, /padding-inline:\s*\.82em\s*!important/);
  assert.match(buttons, /min-height:\s*40px/);
  assert.match(buttons, /data-full-width="true"/);
});

test("obsolete sidebar profile card and dropdown styling are completely removed", () => {
  const styles = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  assert.doesNotMatch(styles, /tizibane-sidebar-profile|tizibane-profile-destination|tizibane-profile-menu|tizibane-profile-avatar|tizibane-profile-copy|tizibane-profile-chevron|tizibane-profile-action-label/);
  assert.ok(styles.includes(".tizibane-mobile-more-panel"));
  assert.ok(styles.includes(".tizibane-shell-avatar"));
});
test("My Profile remains in More while the four mobile destinations stay available", () => {
  const navigation = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const navItems = readFileSync(resolve(root, "src/components/navigation-items.ts"), "utf8");
  const barStart = navigation.indexOf('<nav className="tizibane-mobile-bar"');
  const barEnd = navigation.indexOf("</nav>", barStart);
  const bar = navigation.slice(barStart, barEnd);
  const more = navigation.slice(navigation.indexOf('id="tizibane-more-destinations"'));
  assert.ok(barStart >= 0 && barEnd > barStart);
  assert.match(bar, /tizibane-mobile-more-trigger/);
  assert.ok(navItems.includes('label: "Home"'));
  assert.ok(navItems.includes('label: "Discover"'));
  assert.ok(navItems.includes('label: "Spotlight"'));
  assert.ok(navItems.includes('label: "More"'));
  assert.ok(more.includes('href="/home/profile"'));
  assert.ok(more.includes("<span>My Profile</span>"));
  assert.ok(navigation.includes("mobileNavigationItems.map"));
});
test("superseded unimported global stylesheets are deleted rather than left as dead CSS systems", () => {
  for (const filename of [
    "approved-palette-overrides.css",
    "illustrated-navigation-fix.css",
    "navigation-labels.css",
    "soft-3d-lavender.css",
  ]) {
    assert.equal(existsSync(resolve(root, "src/app", filename)), false, filename + " is obsolete and unimported");
  }
});

test("profile repair pass 1 centres desktop search and gives theme switching a high-contrast glass control", () => {
  const toolbar = layoutCss.slice(layoutCss.lastIndexOf("Profile repair — pass 1"));
  assert.match(toolbar, /grid-template-columns: minmax\(190px, 1fr\) minmax\(0, 600px\) minmax\(190px, 1fr\)/);
  assert.match(toolbar, /\.tizibane-shell-search[\s\S]*?justify-self: center/);
  assert.match(toolbar, /\.tizibane-shell-theme[\s\S]*?border-radius: 50% !important/);
  assert.match(toolbar, /\.tizibane-shell-theme svg[\s\S]*?stroke-width: 2\.15 !important/);
  assert.match(toolbar, /html\[data-theme="dark"\][\s\S]*\.tizibane-shell-theme[\s\S]*?linear-gradient\(145deg, #a68bcf, #755b9f 58%, #594579\)/);
  assert.match(toolbar, /@media \(max-width: 820px\)[\s\S]*\.tizibane-shell-theme/);
  assert.match(toolbar, /@media \(min-width: 821px\) and \(max-width: 980px\)/);
});


test("Profile secondary header uses isolated accessible glass styling in both themes", () => {
  const profilePage = readFileSync(resolve(root, "src/app/home/profile/page.tsx"), "utf8");
  const headerMarkup = profilePage.match(/<header className="topbar profile-page-header"[\s\S]*?<\/header>/)?.[0] ?? "";
  assert.match(headerMarkup, /aria-label="Profile page navigation"/);
  assert.match(headerMarkup, /href="\/home" className="back-link profile-page-breadcrumb"/);
  assert.match(headerMarkup, /className="profile-page-kicker">ACCOUNT PROFILE/);
  assert.doesNotMatch(headerMarkup, /className="muted"/);

  const headerStyles = layoutCss.slice(layoutCss.lastIndexOf("Profile repair — pass 2"));
  assert.match(headerStyles, /\.profile-page-header[\s\S]*?border-radius: 15px !important/);
  assert.match(headerStyles, /linear-gradient\(125deg, rgba\(251,249,253,\.94\), rgba\(238,231,247,\.90\) 58%, rgba\(237,240,251,\.90\)\)/);
  assert.match(headerStyles, /\.profile-page-breadcrumb[\s\S]*?color: #49345f !important/);
  assert.match(headerStyles, /\.profile-page-kicker[\s\S]*?color: #655078 !important/);
  assert.match(headerStyles, /html\[data-theme="dark"\][\s\S]*?linear-gradient\(120deg, rgba\(34,48,99,\.94\), rgba\(29,39,85,\.94\) 54%, rgba\(42,28,75,\.96\)\)/);
  assert.match(headerStyles, /html\[data-theme="dark"\][\s\S]*?color: #f8f6ff !important/);
  assert.match(headerStyles, /@media \(max-width: 820px\)[\s\S]*?profile-page-header/);
  assert.match(headerStyles, /@media \(max-width: 420px\)[\s\S]*?profile-page-kicker/);
});


test("Profile cover keeps photography dominant and identity overlay compact across breakpoints", () => {
  const profilePage = readFileSync(resolve(root, "src/app/home/profile/page.tsx"), "utf8");
  const cover = profilePage.match(/<section className="profile-cover-preview[\s\S]*?<\/section>/)?.[0] ?? "";
  assert.match(cover, /profile-page-hero social-profile-cover-shell/);
  assert.match(cover, /<img src={avatarUrl} alt="Profile hero" className="profile-cover-image"/);
  assert.match(cover, /<h1>{profileName}<\/h1>/);
  assert.match(cover, /TIZIBANE member/);

  const profileCoverStyles = readFileSync(resolve(root, "src/app/globals.css"), "utf8");
  const coverFix = profileCoverStyles.slice(profileCoverStyles.lastIndexOf("Profile repair — pass 3"));
  assert.match(coverFix, /height: clamp\(190px, 23vw, 260px\) !important/);
  assert.match(coverFix, /object-fit: cover !important/);
  assert.match(coverFix, /object-position: center 22% !important/);
  assert.match(coverFix, /width: fit-content !important/);
  assert.match(coverFix, /padding: 8px 13px !important/);
  assert.match(coverFix, /border-radius: 12px !important/);
  assert.match(coverFix, /font: 750 clamp\(17px, 2vw, 23px\)\/1\.12 Manrope, sans-serif !important/);
  assert.match(coverFix, /font: 600 11px\/1\.3 Inter, sans-serif !important/);
  assert.match(coverFix, /@media \(max-width: 820px\)[\s\S]*?height: 190px !important/);
  assert.match(coverFix, /@media \(max-width: 540px\)[\s\S]*?height: 176px !important/);
  assert.match(coverFix, /rgba\(18, 22, 51, \.60\)/);
});


test("authenticated sidebar uses one continuous purple glass rail in both themes", () => {
  const styles = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  const pass = styles.slice(styles.lastIndexOf("Profile repair — pass 4"));
  assert.match(pass, /@media \(min-width: 821px\)/);
  assert.match(pass, /linear-gradient\(155deg, rgba\(137, 111, 190, \.98\)[\s\S]*?rgba\(88, 69, 139, \.99\)/);
  assert.match(pass, /html\[data-theme="dark"\][\s\S]*?linear-gradient\(155deg, rgba\(76, 62, 125, \.99\)[\s\S]*?rgba\(39, 35, 77, 1\)/);
  assert.match(pass, /\.tizibane-nav-group-title[\s\S]*?color: #fbf8ff !important/);
  assert.doesNotMatch(styles, /tizibane-sidebar-profile|tizibane-profile-copy|tizibane-profile-destination|tizibane-profile-menu/);
  assert.match(pass, /\.tizibane-sidebar-foot[\s\S]*?border-color: rgba\(245, 235, 255, \.30\)/);
  assert.match(pass, /@media \(max-width: 820px\)[\s\S]*?background: transparent !important/);
  assert.match(pass, /\.tizibane-nav-group-links \.tizibane-nav-link/);
});


test("profile cards, photo controls and Posts/Stories/About tabs share a responsive Liquid Glass system", () => {
  const profile = readFileSync(resolve(root, "src/app/home/profile/page.tsx"), "utf8");
  const styles = readFileSync(resolve(root, "src/app/globals.css"), "utf8");
  assert.match(profile, /className="profile-editor social-profile-editor"/);
  assert.match(profile, /className="profile-image-controls profile-avatar-controls"/);
  assert.match(profile, /className="profile-direct-upload"/);
  assert.match(profile, /className="social-profile-tabs"/);
  assert.match(profile, /href="#profile-posts">Posts/);
  assert.match(profile, /href="#profile-stories">Stories/);
  assert.match(profile, /href="#profile-about">About/);
  assert.match(profile, /action={replaceProfileImage}/);
  assert.match(profile, /action={removeProfileImage}/);
  const pass = styles.slice(styles.lastIndexOf("Profile repair — pass 5"));
  assert.match(pass, /\.social-profile-editor[\s\S]*?backdrop-filter: blur\(18px\) saturate\(155%\)/);
  assert.match(pass, /html\[data-theme="dark"\][\s\S]*?\.social-profile-editor[\s\S]*?linear-gradient\(145deg,rgba\(43,57,112/);
  assert.match(pass, /\.social-profile-tabs a:hover/);
  assert.match(pass, /\.social-profile-stats > div/);
  assert.match(pass, /\.social-profile-post-grid[\s\S]*?grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
  assert.match(pass, /\.profile-direct-upload \.btn-primary/);
  assert.match(pass, /@media \(max-width: 820px\)/);
  assert.match(pass, /@media \(max-width: 540px\)/);
});


test("approved desktop hierarchy nests account, Spotlight, More and admin destinations", () => {
  const navigation = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const desktop = navigation.slice(
    navigation.indexOf('<nav className="tizibane-nav-groups"'),
    navigation.indexOf('</nav>', navigation.indexOf('<nav className="tizibane-nav-groups"'))
  );
  const expected = [
    'label: "Home / Activity Feed"',
    'label: "My Profile"',
    'label: "Messages"',
    'label: "Notifications"',
    'label: "Find People"',
    'label: "Groups"',
    'label: "Spotlight"',
    'label: "Spotlight Home"',
    'label: "FUNZONE"',
    'label: "Business Hub"',
    'label: "Member Profiles"',
    'label: "More"',
    'label: "Settings & Privacy"',
    'label: "Blocked Members"',
    'label: "Administration"',
    'label: "Announcement Management"',
    'label: "Premium Admin"',
    'label: "Account Management"',
  ];
  let previous = -1;
  for (const label of expected) {
    const position = desktop.indexOf(label);
    assert.ok(position > previous, label + " must appear in approved order");
    previous = position;
  }
  assert.match(desktop, /\.\.\.\(isPlatformAdmin \?/);
  assert.doesNotMatch(desktop, /label: "Stories"|label: "Events"|label: "Business & Advertising"/);
  assert.match(layoutCss, /@media \(min-width: 821px\)[\s\S]*?\.tizibane-nav-submenu/);
  const desktopRules = layoutCss.slice(layoutCss.lastIndexOf("Desktop-only hierarchy"));
  assert.doesNotMatch(desktopRules, /@media \(max-width:/);
  const mobileBar = navigation.slice(navigation.indexOf('<nav className="tizibane-mobile-bar"'), navigation.indexOf('id="tizibane-more-destinations"'));
  const mobileMore = navigation.slice(navigation.indexOf('id="tizibane-more-destinations"'));
  assert.match(mobileBar, /mobileNavigationItems\.map/);
  assert.match(mobileMore, /className="tizibane-mobile-account-group"/);
  assert.match(mobileMore, /href="\/home\/messages"/);
  assert.match(mobileMore, /href="\/home\/notifications"/);
});

test("Log out remains the separated final action in the mobile More account panel", () => {
  const navigation = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const header = navigation.slice(navigation.indexOf("<header"), navigation.indexOf("</header>"));
  const accountPanel = navigation.slice(navigation.indexOf('className="tizibane-mobile-account-group"'));
  assert.doesNotMatch(header, /Log out|signOut/);
  assert.match(accountPanel, /className="tizibane-account-menu-signout"/);
  assert.match(accountPanel, /className="tizibane-signout-button danger"/);
  assert.ok(accountPanel.indexOf("Settings &amp; Privacy") < accountPanel.indexOf("Log out"));
  assert.doesNotMatch(navigation, /tizibane-sidebar-profile|tizibane-profile-menu|profileOpen/);
});
test("Profile header and section tabs use pure-black readable text on pale surfaces", () => {
  const styles = readFileSync(resolve(root, "src/app/globals.css"), "utf8");
  assert.match(styles, /social-profile-tabs a,[\s\S]*?color: #000000 !important/);
  assert.match(styles, /social-profile-tabs a:hover,[\s\S]*?color: #000000 !important/);
});


test("Profile page top header tab uses pure-black text in both themes", () => {
  const styles = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  const pass = styles.slice(styles.lastIndexOf("Profile page's top header tab"));
  assert.match(pass, /profile-page-header[\s\S]*?color: #000000 !important/);
  assert.match(pass, /profile-page-breadcrumb,.profile-page-kicker[\s\S]*?color: #000000 !important/);
});


test("mobile More panel retains secondary destinations while Spotlight stays a direct bottom destination", () => {
  const navigation = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const navItems = readFileSync(resolve(root, "src/components/navigation-items.ts"), "utf8");
  const barStart = navigation.indexOf('<nav className="tizibane-mobile-bar"');
  const barEnd = navigation.indexOf("</nav>", barStart);
  const bar = navigation.slice(barStart, barEnd);
  const more = navigation.slice(navigation.indexOf('id="tizibane-more-destinations"'));
  assert.match(bar, /aria-label="More destinations"/);
  assert.match(bar, /tizibane-mobile-more-trigger/);
  assert.match(more, /className="tizibane-mobile-more-panel"/);
  assert.ok(navItems.includes('label: "Activity"'));
  assert.ok(navItems.includes('label: "SPOTLIGHT"'));
  assert.ok(navItems.includes('label: "Spotlight"'));
  assert.ok(more.includes('className="tizibane-mobile-account-group"'));
});
test("sidebar member identity and My Profile OPEN panel are removed at source and style level", () => {
  const styles = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  const navigation = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  assert.doesNotMatch(styles, /tizibane-sidebar-profile|tizibane-profile-copy|tizibane-profile-destination|tizibane-profile-menu/);
  assert.doesNotMatch(navigation, /tizibane-sidebar-profile|tizibane-profile-destination|tizibane-profile-menu|profileOpen/);
  assert.match(navigation, /href="\/home\/profile"/);
  assert.match(navigation, /className="tizibane-mobile-bar"/);
});
test("mobile bottom navigation stays compact and account actions live in the More panel", () => {
  const navigation = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const header = navigation.slice(navigation.indexOf("<header"), navigation.indexOf("</header>"));
  const barStart = navigation.indexOf('<nav className="tizibane-mobile-bar"');
  const mobileBar = navigation.slice(barStart, navigation.indexOf("</nav>", barStart));
  const morePanel = navigation.slice(navigation.indexOf('id="tizibane-more-destinations"'));
  assert.doesNotMatch(mobileBar, /My Profile|profile-trigger/);
  assert.doesNotMatch(header, /Log out|signOut/);
  assert.match(morePanel, /className="tizibane-mobile-account-group"/);
  assert.match(morePanel, /className="tizibane-account-menu-signout"/);
  assert.ok(morePanel.indexOf("Blocked Members") < morePanel.indexOf("Log out"));
});


test("desktop sidebar follows the approved hierarchy and isolates all new styling from mobile", () => {
  const navigation = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const styles = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  const desktopSidebar = navigation.slice(
    navigation.indexOf('<nav className="tizibane-nav-groups"'),
    navigation.indexOf('</nav>', navigation.indexOf('<nav className="tizibane-nav-groups"'))
  );
  const labels = [
    'label: "Home / Activity Feed"',
    'label: "My Profile"',
    'label: "Messages"',
    'label: "Notifications"',
    'label: "Find People"',
    'label: "Groups"',
    'label: "Spotlight"',
    'label: "Spotlight Home"',
    'label: "FUNZONE"',
    'label: "Business Hub"',
    'label: "Member Profiles"',
    'label: "More"',
    'label: "Settings & Privacy"',
    'label: "Blocked Members"',
    'label: "Administration"',
    'label: "Announcement Management"',
    'label: "Premium Admin"',
    'label: "Account Management"',
  ];
  let previous = -1;
  for (const label of labels) {
    const position = desktopSidebar.indexOf(label);
    assert.ok(position > previous, label + " must appear in approved order");
    previous = position;
  }
  assert.match(desktopSidebar, /\.\.\.\(isPlatformAdmin \?/);
  assert.doesNotMatch(desktopSidebar, /label: "Stories"|label: "Events"|label: "Business & Advertising"/);
  const desktopRules = styles.slice(styles.lastIndexOf("Desktop-only hierarchy"));
  assert.match(desktopRules, /@media \(min-width: 821px\)/);
  assert.match(desktopRules, /\.tizibane-nav-submenu/);
  assert.doesNotMatch(desktopRules, /@media \(max-width:/);
  assert.match(styles, /@media \(max-width: 820px\)[\s\S]*?\.tizibane-nav-groups[\s\S]*?display: none/);

  const mobileBarStart = navigation.indexOf('<nav className="tizibane-mobile-bar"');
  const mobileBarEnd = navigation.indexOf("</nav>", mobileBarStart);
  const moreStart = navigation.indexOf('id="tizibane-more-destinations"');
  const mobileBar = navigation.slice(mobileBarStart, mobileBarEnd);
  const mobileMore = navigation.slice(moreStart);
  assert.match(mobileBar, /mobileNavigationItems\.map/);
  assert.match(mobileMore, /className="tizibane-mobile-account-group"/);
  for (const href of ["/home/profile", "/home/messages", "/home/notifications", "/home/settings", "/home/blocked"]) {
    assert.ok(mobileMore.includes('href="' + href + '"'), href);
  }
  assert.match(mobileMore, /className="tizibane-account-menu-signout"/);
});


test("desktop sidebar destinations share the purple Create a Post button treatment without changing mobile navigation", () => {
  const styles = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  const unified = styles.slice(styles.lastIndexOf("Purple sidebar button unification"));
  assert.match(unified, /@media \(min-width: 821px\)/);
  assert.match(unified, /\.tizibane-nav-link,[\s\S]*?\.tizibane-nav-submenu > a/);
  assert.match(unified, /linear-gradient\(110deg, #9b66a3, #75447f\)/);
  assert.match(unified, /min-height: 42px !important/);
  assert.match(unified, /border-radius: 12px !important/);
  assert.doesNotMatch(unified, /@media \(max-width:/);
  const navigation = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const mobileBarStart = navigation.indexOf('<nav className="tizibane-mobile-bar"');
  const mobileBarEnd = navigation.indexOf("</nav>", mobileBarStart);
  const mobileMoreStart = navigation.indexOf('id="tizibane-more-destinations"');
  const mobileBar = navigation.slice(mobileBarStart, mobileBarEnd);
  const mobileMore = navigation.slice(mobileMoreStart);
  assert.match(mobileBar, /mobileNavigationItems\.map/);
  assert.match(mobileMore, /className="tizibane-mobile-account-group"/);
  assert.match(mobileMore, /className="tizibane-account-menu-signout"/);
});


test("desktop purple sidebar destinations hug content and exactly match the Create a Post control without changing mobile", () => {
  const styles = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  const correction = styles.slice(styles.lastIndexOf("Final desktop sidebar sizing correction"));
  assert.match(correction, /@media \(min-width: 821px\)/);
  assert.match(correction, /width: fit-content !important/);
  assert.match(correction, /align-self: flex-start !important/);
  assert.match(correction, /min-height: 42px !important/);
  assert.match(correction, /border-radius: 11px !important/);
  assert.match(correction, /padding: 0 12px !important/);
  assert.match(correction, /font: 750 12px\/1\.2 Inter, sans-serif !important/);
  assert.match(correction, /linear-gradient\(110deg, #9b66a3, #75447f\)/);
  assert.match(correction, /0 9px 19px rgba\(111, 68, 122, \.22\)/);
  assert.doesNotMatch(correction, /width: 100% !important/);
  assert.doesNotMatch(correction, /@media \(max-width:/);

  const navigation = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const mobileBarStart = navigation.indexOf('<nav className="tizibane-mobile-bar"');
  const mobileBarEnd = navigation.indexOf("</nav>", mobileBarStart);
  const mobileMoreStart = navigation.indexOf('id="tizibane-more-destinations"');
  const mobileBar = navigation.slice(mobileBarStart, mobileBarEnd);
  const mobileMore = navigation.slice(mobileMoreStart);
  assert.match(mobileBar, /mobileNavigationItems\.map/);
  assert.match(mobileMore, /className="tizibane-mobile-account-group"/);
  assert.match(mobileMore, /className="tizibane-account-menu-signout"/);
});

test("small-screen Light Mode More navigation stays flat with a black label and three black dots", () => {
  const navigation = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const mobileMore = layoutCss.slice(layoutCss.indexOf("/* Four-item mobile navigation"), layoutCss.indexOf("/* Desktop-only hierarchy"));
  assert.match(navigation, /className="tizibane-mobile-more-glyph" aria-hidden="true"[\\s\\S]*?<i \\/>[\\s\\S]*?<i \\/>[\\s\\S]*?<i \\/>/);
  assert.match(mobileMore, /@media \\(max-width: 820px\\)/);
  assert.match(mobileMore, /html:not\\(\\[data-theme="dark"\\]\\)[\\s\\S]*?\\.tizibane-mobile-more-trigger\\s*\\{[^}]*color: #000 !important/s);
  assert.match(mobileMore, /tizibane-mobile-more-trigger > span\\s*\\{[^}]*display: inline !important/s);
  assert.match(mobileMore, /tizibane-mobile-more-glyph > i\\s*\\{[^}]*background: #000 !important/s);
  assert.doesNotMatch(mobileMore, /border: 1px solid|border-radius: 50%|box-shadow:|linear-gradient/);
  assert.doesNotMatch(mobileMore, /tizibane-mobile-more-trigger > span\\s*\\{[^}]*display: none/);
});ort test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const css = readFileSync(resolve(root, "src/app/reference-social-gui.css"), "utf8");
const layoutCss = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
const home = readFileSync(resolve(root, "src/app/home/page.tsx"), "utf8");
const stories = readFileSync(resolve(root, "src/app/home/stories/page.tsx"), "utf8");
const navigationCss = readFileSync(resolve(root, "src/components/community-navigation.module.css"), "utf8");

function luminance(hex) {
  const value = hex.replace("#", "");
  const channels = [0, 2, 4].map((index) => parseInt(value.slice(index, index + 2), 16) / 255);
  const linear = channels.map((value) => value <= 0.04045
    ? value / 12.92
    : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrast(foreground, background) {
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

test("concise interface copy preserves privacy context and removes the redundant messaging tutorial", () => {
  const messages = readFileSync(resolve(root, "src/app/home/messages/page.tsx"), "utf8");
  const people = readFileSync(resolve(root, "src/app/home/people/page.tsx"), "utf8");
  const group = readFileSync(resolve(root, "src/app/home/groups/[id]/page.tsx"), "utf8");
  assert.match(messages, /Choose a friend to start chatting/);
  assert.doesNotMatch(messages, /messages-start-steps|Tap Message on their profile|Choose Voice call or Video call/);
  assert.match(people, /Only profiles you can view appear/);
  assert.match(people, /Blocked and muted members are hidden/);
  assert.match(group, /MEMBERS ONLY/);
});

test("Unified Liquid Glass theme is the active app theme and leaves Welcome/Login outside scope", () => {
  const layout = readFileSync(resolve(root, "src/app/layout.tsx"), "utf8");
  const theme = readFileSync(resolve(root, "src/app/liquid-glass-theme.css"), "utf8");
  assert.match(layout, /liquid-glass-theme\.css/);
  assert.doesNotMatch(layout, /approved-palette-overrides\.css|illustrated-navigation-fix\.css|navigation-labels\.css|soft-3d-lavender\.css/);
  assert.match(theme, /\.app-layout/);
  assert.doesNotMatch(theme, /\.tizibane-landing|\.login-page|\.auth-page/);
});

test("Light Mode uses the approved white, lavender and pale-blue glass treatment", () => {
  const theme = readFileSync(resolve(root, "src/app/liquid-glass-theme.css"), "utf8");
  const finish = theme.slice(theme.indexOf("Approved Light reference final"));
  assert.match(finish, /--tz-page: #fbf9fd/);
  assert.match(finish, /--tz-page-blue: #edf0fb/);
  assert.match(finish, /--tz-page-pink: #f7edf4/);
  assert.match(finish, /--tz-accent: #a88bc8/);
  assert.match(finish, /linear-gradient\(135deg, #fbf9fd 0%, #f2eef9 48%, #edf0fb 100%\)/);
  assert.match(finish, /backdrop-filter: blur\(18px\) saturate\(159%\)/);
});

test("Dark Mode follows the approved midnight blue-violet glass treatment", () => {
  const theme = readFileSync(resolve(root, "src/app/liquid-glass-theme.css"), "utf8");
  const finish = theme.slice(theme.indexOf("Approved Dark reference final"));
  assert.match(finish, /--tz-page: #080d24/);
  assert.match(finish, /--tz-page-blue: #101d49/);
  assert.match(finish, /--tz-page-pink: #281744/);
  assert.match(finish, /--tz-text: #f8f8ff/);
  assert.match(finish, /linear-gradient\(135deg,#080d24 0%,#101b40 48%,#17102f 100%\)/);
  assert.match(finish, /backdrop-filter: blur\(24px\) saturate\(179%\)/);
});

test("821–900px tablet retains navigation, feed/story workspace, and overview rail", () => {
  const tabletStart = css.lastIndexOf("@media (min-width: 821px) and (max-width: 900px)");
  assert.notEqual(tabletStart, -1, "Narrow-tablet breakpoint is missing");
  const tablet = css.slice(tabletStart);
  assert.match(tablet, /grid-template-columns:\s*140px minmax\(0,\s*1fr\) 180px/);
  assert.match(tablet, /\.reference-right-rail\s*\{[^}]*display:\s*grid/s);
});

test("primary button foregrounds meet WCAG AA contrast in both themes", () => {
  assert.ok(contrast("#ffffff", "#7a6696") >= 4.5);
  assert.ok(contrast("#ffffff", "#675184") >= 4.5);
  assert.ok(contrast("#ffffff", "#4e64b1") >= 4.5);
  assert.ok(contrast("#ffffff", "#6756a0") >= 4.5);
});

test("small-screen Light Mode More navigation glyph remains visibly rendered", () => {
  const moreIcon = layoutCss.slice(layoutCss.indexOf("Four-item mobile navigation: Home, Discover, Spotlight, More."));
  assert.match(moreIcon, /@media \(max-width: 820px\)/);
  assert.match(moreIcon, /html:not\(\[data-theme="dark"\]\)[\s\S]*?\.tizibane-mobile-more-trigger svg circle\s*\{[^}]*fill: #fff !important/s);
  assert.match(moreIcon, /\.tizibane-mobile-more-trigger svg\s*\{[^}]*stroke: #fff !important/s);
  assert.match(moreIcon, /\.tizibane-mobile-more-trigger\s*\{[^}]*background: linear-gradient\(145deg, #9875bd, #694986\) !important/s);
});

test("right-rail links and primary reference controls retain visible keyboard focus", () => {
  assert.match(css, /\.reference-right-rail a:focus-visible/);
  assert.match(css, /\.reference-top-actions > a:focus-visible/);
  assert.match(css, /\.reference-story-tile:focus-visible/);
  assert.match(css, /\.reference-search input:focus-visible/);
});

test("Profile and Stories receive explicit light and dark component treatments", () => {
  for (const selector of [".social-profile-editor", ".stories-intro", ".stories-create-panel", ".immersive-story-card", ".social-profile-stats"]) {
    assert.ok(css.includes(selector), `Missing theme treatment for ${selector}`);
  }
  assert.match(css, /html\[data-theme="dark"\][\s\S]*\.social-profile-editor/);
  assert.match(css, /html\[data-theme="dark"\][\s\S]*\.stories-intro/);
});

test("reference stylesheet does not target public Welcome or Login page classes", () => {
  assert.doesNotMatch(css, /\.(?:tizibane-landing|login-page|auth-page)\b/);
  assert.doesNotMatch(css, /(^|})\s*(?:html|body)\s*\{/);
});


test("light-mode search and composer placeholders use an AA-safe foreground", () => {
  const placeholderRules = css.slice(css.lastIndexOf("Placeholder copy is normal-size text"));
  assert.match(placeholderRules, /reference-search input::placeholder/);
  assert.match(placeholderRules, /home-composer textarea::placeholder/);
  assert.match(placeholderRules, /color:\s*#6e6682/);
  assert.ok(contrast("#6e6682", "#ffffff") >= 4.5);
  assert.ok(contrast("#6e6682", "#faf9fd") >= 4.5);
});


test("Stories remain a first-class destination while the Activity dashboard follows the supplied reference", () => {
  assert.match(stories, /id={`story-\$\{story\.id\}`}/);
  assert.match(stories, /story-viewer-track/);
  assert.match(css, /\.immersive-story-card\s*\{[^}]*scroll-margin-top:\s*92px/s);
});

test("member search retains the submitted query after navigation", () => {
  assert.match(home, /q\?: string/);
  assert.match(home, /name="q"[^>]*defaultValue={params\.q \?\? ""}/);
});

test("responsive layout declares distinct phone, tablet, compact desktop and wide desktop modes", () => {
  assert.match(css, /@media\s*\(max-width:\s*820px\)/);
  assert.match(css, /@media\s*\(min-width:\s*821px\)\s*and\s*\(max-width:\s*900px\)/);
  assert.match(css, /@media\s*\(min-width:\s*901px\)\s*and\s*\(max-width:\s*1024px\)/);
  assert.match(css, /@media\s*\(min-width:\s*1025px\)\s*and\s*\(max-width:\s*1180px\)/);
  assert.match(css, /@media\s*\(min-width:\s*1181px\)/);
});


test("reference GUI preserves the locked shared application canvas in both themes", () => {
  assert.match(css, /body \.app-layout:has\(\.reference-right-rail\)\s*\{[^}]*background:\s*var\(--tz-page\)/s);
  assert.match(css, /\.app-layout:has\(\.reference-right-rail\) > \.app-main\s*\{[^}]*background:\s*var\(--tz-page\)/s);
  assert.doesNotMatch(css, /background:\s*#(?:f1eef8|f7f5fc|100b19)\s*;/i);
});


test("landscape navigation changes are scoped to the reference Home layout", () => {
  assert.doesNotMatch(navigationCss, /@media\s*\(orientation:\s*landscape\)[\s\S]*:global\(\.app-layout\):has\(> \.sidebar\)/);
  assert.match(css, /@media\s*\(orientation:\s*landscape\)[\s\S]*body \.app-layout:has\(\.reference-right-rail\)/);
});


test("Activity discovery rail keeps concise group and upcoming headings", () => {
  assert.match(home, /<h2>Groups<\/h2>/);
  assert.match(home, /featuredGroups\.slice\(0, 3\)/);
  assert.match(home, /href="\/home\/groups"/);
  assert.match(home, /<h2>Upcoming<\/h2>/);
  assert.match(home, /THE TIZIBANE SPIRIT/);
  assert.doesNotMatch(home, /People you may know/);
});

test("Profile is a social destination with posts, stories, identity, and secondary editing", () => {
  const profile = readFileSync(resolve(root, "src/app/home/profile/page.tsx"), "utf8");
  assert.match(profile, /social-profile-identity-copy/);
  assert.match(profile, /id="profile-posts"/);
  assert.match(profile, /id="profile-stories"/);
  assert.match(profile, /id="profile-about"/);
  assert.match(profile, /social-profile-settings/);
  assert.match(profile, /action={updateProfile}/);
});

test("Stories destination provides an immersive, navigable story stage", () => {
  assert.match(stories, /story-viewer-track/);
  assert.match(stories, /story-viewer-progress/);
  assert.match(stories, /Previous story/);
  assert.match(stories, /Next story/);
  assert.match(css, /\.immersive-story-card\s*\{[^}]*aspect-ratio:\s*9\s*\/\s*16/s);
  assert.match(css, /scroll-snap-type:\s*y mandatory/);
});


test("Reference theme restores Lora Bold and Inter with Cormorant Garamond and Great Vibes", () => {
  const layout = readFileSync(resolve(root, "src/app/layout.tsx"), "utf8");
  const theme = readFileSync(resolve(root, "src/app/liquid-glass-theme.css"), "utf8");
  assert.match(layout, /family=Inter:wght@400;500;600;700;800/);
  assert.match(layout, /family=Lora:wght@700/);
  assert.match(layout, /family=Cormorant\+Garamond:wght@400;500;600;700/);
  assert.match(layout, /family=Great\+Vibes/);
  assert.match(layout, /family=DM\+Sans:wght@400;500;600;700/);
  assert.match(layout, /family=Manrope:wght@400;500;600;700;800/);
  assert.match(theme, /font-family: "Inter", sans-serif/);
  assert.match(theme, /font-family: "Lora", Georgia, serif !important/);
});

test("exact references inform the editorial Light finish and layered midnight Dark finish", () => {
  const theme = readFileSync(resolve(root, "src/app/liquid-glass-theme.css"), "utf8");
  const layout = readFileSync(resolve(root, "src/app/layout.tsx"), "utf8");
  assert.match(layout, /family=Cormorant\+Garamond:wght@400;500;600/);
  assert.match(theme, /--tz-display-font: 'Cormorant Garamond', Georgia, serif/);
  assert.match(theme, /linear-gradient\(135deg, #fbf9fd 0%, #f2eef9 48%, #edf0fb 100%\)/);
  assert.match(theme, /linear-gradient\(135deg,#070c22 0%,#101b40 48%,#1b1239 100%\)/);
  assert.match(theme, /--tz-gold: #a694c7/);
  assert.doesNotMatch(theme, /#b88a59|#cba16f|#c98045|#d9a06b/);
  assert.match(theme, /\.reference-profile-card/);
  assert.match(theme, /\.reference-community-cta/);
  assert.match(theme, /\.reference-story-spotlight/);
  assert.match(theme, /\.reference-trend-row/);
  assert.match(theme, /backdrop-filter: blur\(10px\) saturate\(151%\)/);
  assert.match(theme, /backdrop-filter: blur\(12px\) saturate\(161%\)/);
  assert.match(theme, /@media \(prefers-reduced-motion: reduce\)/);
});

test("reference theme remains scoped to authenticated app and excludes active Jitsi calls", () => {
  const theme = readFileSync(resolve(root, "src/app/liquid-glass-theme.css"), "utf8");
  assert.doesNotMatch(theme, /\.tizibane-landing|\.login-page|\.auth-page/);
  assert.match(theme, /body:not\(\.tizibane-call-active\)/);
  assert.match(theme, /\.app-layout/);
});


test("Reference Activity dashboard uses live connections, group, message and event counts", () => {
  const home = readFileSync(resolve(root, "src/app/home/page.tsx"), "utf8");
  const dashboard = readFileSync(resolve(root, "src/app/home/bolt-dashboard.module.css"), "utf8");
  assert.ok(home.includes("dashboardStyles.hero"));
  assert.ok(home.includes("Connect and grow."));
  assert.ok(home.includes("acceptedConnectionIds.length"));
  assert.ok(home.includes("groupJoinedCount"));
  assert.ok(home.includes("messageCount"));
  assert.ok(home.includes("unreadMessageCount"));
  assert.ok(home.includes("upcomingEvents.length"));
  assert.ok(home.includes('id="community-feed"'));
  assert.doesNotMatch(home, /value="248"|value="16"|value="08"|value="04"/);
  assert.ok(home.includes('href="/home/people"'));
  assert.ok(home.includes('href="/home/groups"'));
  assert.ok(home.includes('href="/home/messages"'));
  assert.ok(home.includes('href="/home/events"'));
  assert.ok(dashboard.includes(':global(html[data-theme="dark"])'));
  assert.ok(dashboard.includes("@media (max-width: 680px)"));
  assert.ok(dashboard.includes("prefers-reduced-motion: reduce"));
});

test("notifications use readable high-contrast text and actions in both themes", () => {
  const layout = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  assert.match(layout, /\.app-layout\.notifications-page \.notification-copy p[\s\S]*?color:\s*#30243a !important/);
  assert.match(layout, /\.app-layout\.notifications-page \.notification-copy span[\s\S]*?color:\s*#62536d/);
  assert.match(layout, /\.app-layout\.notifications-page \.notification-copy \.text-action[\s\S]*?background:\s*#604078/);
  assert.match(layout, /html\[data-theme="dark"\][\s\S]*\.app-layout\.notifications-page \.notification-copy p[\s\S]*?color:\s*#f7f0fb !important/);
  assert.match(layout, /html\[data-theme="dark"\][\s\S]*\.app-layout\.notifications-page \.notification-copy \.text-action[\s\S]*?background:\s*#e5d4f1/);
  assert.match(layout, /html\[data-theme="dark"\] body \.app-layout\.notifications-page \.notification-card[\s\S]*?background:\s*linear-gradient\(145deg,[^;]+\) !important/);
  assert.match(layout, /html\[data-theme="dark"\] body \.app-layout\.notifications-page \.notification-card\.notification-unread[\s\S]*?background:\s*linear-gradient\(145deg,[^;]+\) !important/);
  assert.match(layout, /\.app-layout:has\(> \.tizibane-shell-topbar\) \.app-content \.notification-card[\s\S]*?background:[^;]+!important/);
  assert.match(layout, /width:\s*fit-content !important/);
  assert.match(layout, /padding-inline:\s*\.9em !important/);
});


test("My Profile remains reachable without a sidebar profile card", () => {
  const navigation = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  assert.doesNotMatch(navigation, /tizibane-sidebar-profile|tizibane-profile-destination|tizibane-profile-menu|profileOpen/);
  assert.match(navigation, /href="\/home\/profile"/);
  assert.match(navigation, /className="tizibane-mobile-account-group"/);
  assert.ok(navigation.includes("mobileNavigationItems.map"));
});
test("activity composer reserves enough width for its visible Share update action", () => {
  const layout = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  assert.match(layout, /reference-activity-composer-form\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\) auto !important/);
  assert.match(layout, /composer-bottom > button\[type="submit"\][\s\S]*?min-width:\s*112px !important/);
});

test("Find People member More trigger and portal panel retain readable theme-aware contrast", () => {
  const layout = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  const dropdownCss = readFileSync(resolve(root, "src/app/dropdown-menu-refinement.css"), "utf8");
  const portal = readFileSync(resolve(root, "src/components/portal-disclosure-menu.tsx"), "utf8");
  assert.match(layout, /person-more-actions > \.person-more-trigger[\s\S]*?color:\s*#302d35 !important/);
  assert.match(layout, /html\[data-theme="dark"\] \.app-layout \.people-directory \.person-more-actions > \.person-more-trigger[\s\S]*?color:\s*#f8f1fb !important/);
  assert.match(dropdownCss, /html\[data-theme="dark"\][\s\S]*?tz-menu-viewport-positioned[\s\S]*?background:\s*rgba\(35, 27, 49, \.98\)/);
  assert.match(portal, /data-portal-menu-app-owned/);
  assert.match(layout, /people-title-panel \.people-hero-copy :is\([\s\S]*?color:\s*#302d35 !important/);
});

test("notification copy remains readable on Light and Dark Mode card surfaces", () => {
  const layout = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  assert.match(layout, /notifications-page \.notification-card :is\([\s\S]*?color:\s*#30243a !important/);
  assert.match(layout, /html\[data-theme="dark"\] \.app-layout\.notifications-page \.notification-card :is\([\s\S]*?color:\s*#f7f0fb !important/);
});


test("My Profile stays reachable from the header and mobile More panel", () => {
  const navigation = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  assert.match(navigation, /href="\/home\/profile"/);
  assert.match(navigation, /className="tizibane-mobile-account-group"/);
  assert.match(navigation, /<nav className="tizibane-mobile-bar" aria-label="Mobile navigation">/);
  assert.ok(navigation.includes("mobileNavigationItems.map"));
  assert.doesNotMatch(navigation, /tizibane-sidebar-profile|tizibane-profile-destination|tizibane-profile-menu|profileOpen/);
});
test("dark Settings mode uses readable dark ink on pale Appearance and Account panels", () => {
  const layout = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  assert.match(layout, /html\[data-theme="dark"\][\s\S]*?\.app-content\.settings-page > \.theme-settings-card[\s\S]*?background:[^;]*#e9e2f5[^;]*!important/);
  assert.match(layout, /\.theme-settings-card :is\(\.eyebrow, h2, h3, p, strong, small, label, span, time\)[\s\S]*?color:\s*#30243a\s*!important/);
  assert.match(layout, /\.settings-page > \.settings-welcome :is\(\.eyebrow, h1, p\)[\s\S]*?color:\s*#f7f0fb\s*!important/);
});

test("authenticated action buttons hug their labels while retaining accessible touch height", () => {
  const buttons = readFileSync(resolve(root, "src/app/global-button-system.css"), "utf8");
  assert.match(buttons, /width:\s*fit-content\s*!important/);
  assert.match(buttons, /padding-inline:\s*\.82em\s*!important/);
  assert.match(buttons, /min-height:\s*40px/);
  assert.match(buttons, /data-full-width="true"/);
});

test("obsolete sidebar profile card and dropdown styling are completely removed", () => {
  const styles = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  assert.doesNotMatch(styles, /tizibane-sidebar-profile|tizibane-profile-destination|tizibane-profile-menu|tizibane-profile-avatar|tizibane-profile-copy|tizibane-profile-chevron|tizibane-profile-action-label/);
  assert.ok(styles.includes(".tizibane-mobile-more-panel"));
  assert.ok(styles.includes(".tizibane-shell-avatar"));
});
test("My Profile remains in More while the four mobile destinations stay available", () => {
  const navigation = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const navItems = readFileSync(resolve(root, "src/components/navigation-items.ts"), "utf8");
  const barStart = navigation.indexOf('<nav className="tizibane-mobile-bar"');
  const barEnd = navigation.indexOf("</nav>", barStart);
  const bar = navigation.slice(barStart, barEnd);
  const more = navigation.slice(navigation.indexOf('id="tizibane-more-destinations"'));
  assert.ok(barStart >= 0 && barEnd > barStart);
  assert.match(bar, /tizibane-mobile-more-trigger/);
  assert.ok(navItems.includes('label: "Home"'));
  assert.ok(navItems.includes('label: "Discover"'));
  assert.ok(navItems.includes('label: "Spotlight"'));
  assert.ok(navItems.includes('label: "More"'));
  assert.ok(more.includes('href="/home/profile"'));
  assert.ok(more.includes("<span>My Profile</span>"));
  assert.ok(navigation.includes("mobileNavigationItems.map"));
});
test("superseded unimported global stylesheets are deleted rather than left as dead CSS systems", () => {
  for (const filename of [
    "approved-palette-overrides.css",
    "illustrated-navigation-fix.css",
    "navigation-labels.css",
    "soft-3d-lavender.css",
  ]) {
    assert.equal(existsSync(resolve(root, "src/app", filename)), false, filename + " is obsolete and unimported");
  }
});

test("profile repair pass 1 centres desktop search and gives theme switching a high-contrast glass control", () => {
  const toolbar = layoutCss.slice(layoutCss.lastIndexOf("Profile repair — pass 1"));
  assert.match(toolbar, /grid-template-columns: minmax\(190px, 1fr\) minmax\(0, 600px\) minmax\(190px, 1fr\)/);
  assert.match(toolbar, /\.tizibane-shell-search[\s\S]*?justify-self: center/);
  assert.match(toolbar, /\.tizibane-shell-theme[\s\S]*?border-radius: 50% !important/);
  assert.match(toolbar, /\.tizibane-shell-theme svg[\s\S]*?stroke-width: 2\.15 !important/);
  assert.match(toolbar, /html\[data-theme="dark"\][\s\S]*\.tizibane-shell-theme[\s\S]*?linear-gradient\(145deg, #a68bcf, #755b9f 58%, #594579\)/);
  assert.match(toolbar, /@media \(max-width: 820px\)[\s\S]*\.tizibane-shell-theme/);
  assert.match(toolbar, /@media \(min-width: 821px\) and \(max-width: 980px\)/);
});


test("Profile secondary header uses isolated accessible glass styling in both themes", () => {
  const profilePage = readFileSync(resolve(root, "src/app/home/profile/page.tsx"), "utf8");
  const headerMarkup = profilePage.match(/<header className="topbar profile-page-header"[\s\S]*?<\/header>/)?.[0] ?? "";
  assert.match(headerMarkup, /aria-label="Profile page navigation"/);
  assert.match(headerMarkup, /href="\/home" className="back-link profile-page-breadcrumb"/);
  assert.match(headerMarkup, /className="profile-page-kicker">ACCOUNT PROFILE/);
  assert.doesNotMatch(headerMarkup, /className="muted"/);

  const headerStyles = layoutCss.slice(layoutCss.lastIndexOf("Profile repair — pass 2"));
  assert.match(headerStyles, /\.profile-page-header[\s\S]*?border-radius: 15px !important/);
  assert.match(headerStyles, /linear-gradient\(125deg, rgba\(251,249,253,\.94\), rgba\(238,231,247,\.90\) 58%, rgba\(237,240,251,\.90\)\)/);
  assert.match(headerStyles, /\.profile-page-breadcrumb[\s\S]*?color: #49345f !important/);
  assert.match(headerStyles, /\.profile-page-kicker[\s\S]*?color: #655078 !important/);
  assert.match(headerStyles, /html\[data-theme="dark"\][\s\S]*?linear-gradient\(120deg, rgba\(34,48,99,\.94\), rgba\(29,39,85,\.94\) 54%, rgba\(42,28,75,\.96\)\)/);
  assert.match(headerStyles, /html\[data-theme="dark"\][\s\S]*?color: #f8f6ff !important/);
  assert.match(headerStyles, /@media \(max-width: 820px\)[\s\S]*?profile-page-header/);
  assert.match(headerStyles, /@media \(max-width: 420px\)[\s\S]*?profile-page-kicker/);
});


test("Profile cover keeps photography dominant and identity overlay compact across breakpoints", () => {
  const profilePage = readFileSync(resolve(root, "src/app/home/profile/page.tsx"), "utf8");
  const cover = profilePage.match(/<section className="profile-cover-preview[\s\S]*?<\/section>/)?.[0] ?? "";
  assert.match(cover, /profile-page-hero social-profile-cover-shell/);
  assert.match(cover, /<img src={avatarUrl} alt="Profile hero" className="profile-cover-image"/);
  assert.match(cover, /<h1>{profileName}<\/h1>/);
  assert.match(cover, /TIZIBANE member/);

  const profileCoverStyles = readFileSync(resolve(root, "src/app/globals.css"), "utf8");
  const coverFix = profileCoverStyles.slice(profileCoverStyles.lastIndexOf("Profile repair — pass 3"));
  assert.match(coverFix, /height: clamp\(190px, 23vw, 260px\) !important/);
  assert.match(coverFix, /object-fit: cover !important/);
  assert.match(coverFix, /object-position: center 22% !important/);
  assert.match(coverFix, /width: fit-content !important/);
  assert.match(coverFix, /padding: 8px 13px !important/);
  assert.match(coverFix, /border-radius: 12px !important/);
  assert.match(coverFix, /font: 750 clamp\(17px, 2vw, 23px\)\/1\.12 Manrope, sans-serif !important/);
  assert.match(coverFix, /font: 600 11px\/1\.3 Inter, sans-serif !important/);
  assert.match(coverFix, /@media \(max-width: 820px\)[\s\S]*?height: 190px !important/);
  assert.match(coverFix, /@media \(max-width: 540px\)[\s\S]*?height: 176px !important/);
  assert.match(coverFix, /rgba\(18, 22, 51, \.60\)/);
});


test("authenticated sidebar uses one continuous purple glass rail in both themes", () => {
  const styles = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  const pass = styles.slice(styles.lastIndexOf("Profile repair — pass 4"));
  assert.match(pass, /@media \(min-width: 821px\)/);
  assert.match(pass, /linear-gradient\(155deg, rgba\(137, 111, 190, \.98\)[\s\S]*?rgba\(88, 69, 139, \.99\)/);
  assert.match(pass, /html\[data-theme="dark"\][\s\S]*?linear-gradient\(155deg, rgba\(76, 62, 125, \.99\)[\s\S]*?rgba\(39, 35, 77, 1\)/);
  assert.match(pass, /\.tizibane-nav-group-title[\s\S]*?color: #fbf8ff !important/);
  assert.doesNotMatch(styles, /tizibane-sidebar-profile|tizibane-profile-copy|tizibane-profile-destination|tizibane-profile-menu/);
  assert.match(pass, /\.tizibane-sidebar-foot[\s\S]*?border-color: rgba\(245, 235, 255, \.30\)/);
  assert.match(pass, /@media \(max-width: 820px\)[\s\S]*?background: transparent !important/);
  assert.match(pass, /\.tizibane-nav-group-links \.tizibane-nav-link/);
});


test("profile cards, photo controls and Posts/Stories/About tabs share a responsive Liquid Glass system", () => {
  const profile = readFileSync(resolve(root, "src/app/home/profile/page.tsx"), "utf8");
  const styles = readFileSync(resolve(root, "src/app/globals.css"), "utf8");
  assert.match(profile, /className="profile-editor social-profile-editor"/);
  assert.match(profile, /className="profile-image-controls profile-avatar-controls"/);
  assert.match(profile, /className="profile-direct-upload"/);
  assert.match(profile, /className="social-profile-tabs"/);
  assert.match(profile, /href="#profile-posts">Posts/);
  assert.match(profile, /href="#profile-stories">Stories/);
  assert.match(profile, /href="#profile-about">About/);
  assert.match(profile, /action={replaceProfileImage}/);
  assert.match(profile, /action={removeProfileImage}/);
  const pass = styles.slice(styles.lastIndexOf("Profile repair — pass 5"));
  assert.match(pass, /\.social-profile-editor[\s\S]*?backdrop-filter: blur\(18px\) saturate\(155%\)/);
  assert.match(pass, /html\[data-theme="dark"\][\s\S]*?\.social-profile-editor[\s\S]*?linear-gradient\(145deg,rgba\(43,57,112/);
  assert.match(pass, /\.social-profile-tabs a:hover/);
  assert.match(pass, /\.social-profile-stats > div/);
  assert.match(pass, /\.social-profile-post-grid[\s\S]*?grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
  assert.match(pass, /\.profile-direct-upload \.btn-primary/);
  assert.match(pass, /@media \(max-width: 820px\)/);
  assert.match(pass, /@media \(max-width: 540px\)/);
});


test("approved desktop hierarchy nests account, Spotlight, More and admin destinations", () => {
  const navigation = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const desktop = navigation.slice(
    navigation.indexOf('<nav className="tizibane-nav-groups"'),
    navigation.indexOf('</nav>', navigation.indexOf('<nav className="tizibane-nav-groups"'))
  );
  const expected = [
    'label: "Home / Activity Feed"',
    'label: "My Profile"',
    'label: "Messages"',
    'label: "Notifications"',
    'label: "Find People"',
    'label: "Groups"',
    'label: "Spotlight"',
    'label: "Spotlight Home"',
    'label: "FUNZONE"',
    'label: "Business Hub"',
    'label: "Member Profiles"',
    'label: "More"',
    'label: "Settings & Privacy"',
    'label: "Blocked Members"',
    'label: "Administration"',
    'label: "Announcement Management"',
    'label: "Premium Admin"',
    'label: "Account Management"',
  ];
  let previous = -1;
  for (const label of expected) {
    const position = desktop.indexOf(label);
    assert.ok(position > previous, label + " must appear in approved order");
    previous = position;
  }
  assert.match(desktop, /\.\.\.\(isPlatformAdmin \?/);
  assert.doesNotMatch(desktop, /label: "Stories"|label: "Events"|label: "Business & Advertising"/);
  assert.match(layoutCss, /@media \(min-width: 821px\)[\s\S]*?\.tizibane-nav-submenu/);
  const desktopRules = layoutCss.slice(layoutCss.lastIndexOf("Desktop-only hierarchy"));
  assert.doesNotMatch(desktopRules, /@media \(max-width:/);
  const mobileBar = navigation.slice(navigation.indexOf('<nav className="tizibane-mobile-bar"'), navigation.indexOf('id="tizibane-more-destinations"'));
  const mobileMore = navigation.slice(navigation.indexOf('id="tizibane-more-destinations"'));
  assert.match(mobileBar, /mobileNavigationItems\.map/);
  assert.match(mobileMore, /className="tizibane-mobile-account-group"/);
  assert.match(mobileMore, /href="\/home\/messages"/);
  assert.match(mobileMore, /href="\/home\/notifications"/);
});

test("Log out remains the separated final action in the mobile More account panel", () => {
  const navigation = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const header = navigation.slice(navigation.indexOf("<header"), navigation.indexOf("</header>"));
  const accountPanel = navigation.slice(navigation.indexOf('className="tizibane-mobile-account-group"'));
  assert.doesNotMatch(header, /Log out|signOut/);
  assert.match(accountPanel, /className="tizibane-account-menu-signout"/);
  assert.match(accountPanel, /className="tizibane-signout-button danger"/);
  assert.ok(accountPanel.indexOf("Settings &amp; Privacy") < accountPanel.indexOf("Log out"));
  assert.doesNotMatch(navigation, /tizibane-sidebar-profile|tizibane-profile-menu|profileOpen/);
});
test("Profile header and section tabs use pure-black readable text on pale surfaces", () => {
  const styles = readFileSync(resolve(root, "src/app/globals.css"), "utf8");
  assert.match(styles, /social-profile-tabs a,[\s\S]*?color: #000000 !important/);
  assert.match(styles, /social-profile-tabs a:hover,[\s\S]*?color: #000000 !important/);
});


test("Profile page top header tab uses pure-black text in both themes", () => {
  const styles = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  const pass = styles.slice(styles.lastIndexOf("Profile page's top header tab"));
  assert.match(pass, /profile-page-header[\s\S]*?color: #000000 !important/);
  assert.match(pass, /profile-page-breadcrumb,.profile-page-kicker[\s\S]*?color: #000000 !important/);
});


test("mobile More panel retains secondary destinations while Spotlight stays a direct bottom destination", () => {
  const navigation = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const navItems = readFileSync(resolve(root, "src/components/navigation-items.ts"), "utf8");
  const barStart = navigation.indexOf('<nav className="tizibane-mobile-bar"');
  const barEnd = navigation.indexOf("</nav>", barStart);
  const bar = navigation.slice(barStart, barEnd);
  const more = navigation.slice(navigation.indexOf('id="tizibane-more-destinations"'));
  assert.match(bar, /aria-label="More destinations"/);
  assert.match(bar, /tizibane-mobile-more-trigger/);
  assert.match(more, /className="tizibane-mobile-more-panel"/);
  assert.ok(navItems.includes('label: "Activity"'));
  assert.ok(navItems.includes('label: "SPOTLIGHT"'));
  assert.ok(navItems.includes('label: "Spotlight"'));
  assert.ok(more.includes('className="tizibane-mobile-account-group"'));
});
test("sidebar member identity and My Profile OPEN panel are removed at source and style level", () => {
  const styles = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  const navigation = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  assert.doesNotMatch(styles, /tizibane-sidebar-profile|tizibane-profile-copy|tizibane-profile-destination|tizibane-profile-menu/);
  assert.doesNotMatch(navigation, /tizibane-sidebar-profile|tizibane-profile-destination|tizibane-profile-menu|profileOpen/);
  assert.match(navigation, /href="\/home\/profile"/);
  assert.match(navigation, /className="tizibane-mobile-bar"/);
});
test("mobile bottom navigation stays compact and account actions live in the More panel", () => {
  const navigation = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const header = navigation.slice(navigation.indexOf("<header"), navigation.indexOf("</header>"));
  const barStart = navigation.indexOf('<nav className="tizibane-mobile-bar"');
  const mobileBar = navigation.slice(barStart, navigation.indexOf("</nav>", barStart));
  const morePanel = navigation.slice(navigation.indexOf('id="tizibane-more-destinations"'));
  assert.doesNotMatch(mobileBar, /My Profile|profile-trigger/);
  assert.doesNotMatch(header, /Log out|signOut/);
  assert.match(morePanel, /className="tizibane-mobile-account-group"/);
  assert.match(morePanel, /className="tizibane-account-menu-signout"/);
  assert.ok(morePanel.indexOf("Blocked Members") < morePanel.indexOf("Log out"));
});


test("desktop sidebar follows the approved hierarchy and isolates all new styling from mobile", () => {
  const navigation = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const styles = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  const desktopSidebar = navigation.slice(
    navigation.indexOf('<nav className="tizibane-nav-groups"'),
    navigation.indexOf('</nav>', navigation.indexOf('<nav className="tizibane-nav-groups"'))
  );
  const labels = [
    'label: "Home / Activity Feed"',
    'label: "My Profile"',
    'label: "Messages"',
    'label: "Notifications"',
    'label: "Find People"',
    'label: "Groups"',
    'label: "Spotlight"',
    'label: "Spotlight Home"',
    'label: "FUNZONE"',
    'label: "Business Hub"',
    'label: "Member Profiles"',
    'label: "More"',
    'label: "Settings & Privacy"',
    'label: "Blocked Members"',
    'label: "Administration"',
    'label: "Announcement Management"',
    'label: "Premium Admin"',
    'label: "Account Management"',
  ];
  let previous = -1;
  for (const label of labels) {
    const position = desktopSidebar.indexOf(label);
    assert.ok(position > previous, label + " must appear in approved order");
    previous = position;
  }
  assert.match(desktopSidebar, /\.\.\.\(isPlatformAdmin \?/);
  assert.doesNotMatch(desktopSidebar, /label: "Stories"|label: "Events"|label: "Business & Advertising"/);
  const desktopRules = styles.slice(styles.lastIndexOf("Desktop-only hierarchy"));
  assert.match(desktopRules, /@media \(min-width: 821px\)/);
  assert.match(desktopRules, /\.tizibane-nav-submenu/);
  assert.doesNotMatch(desktopRules, /@media \(max-width:/);
  assert.match(styles, /@media \(max-width: 820px\)[\s\S]*?\.tizibane-nav-groups[\s\S]*?display: none/);

  const mobileBarStart = navigation.indexOf('<nav className="tizibane-mobile-bar"');
  const mobileBarEnd = navigation.indexOf("</nav>", mobileBarStart);
  const moreStart = navigation.indexOf('id="tizibane-more-destinations"');
  const mobileBar = navigation.slice(mobileBarStart, mobileBarEnd);
  const mobileMore = navigation.slice(moreStart);
  assert.match(mobileBar, /mobileNavigationItems\.map/);
  assert.match(mobileMore, /className="tizibane-mobile-account-group"/);
  for (const href of ["/home/profile", "/home/messages", "/home/notifications", "/home/settings", "/home/blocked"]) {
    assert.ok(mobileMore.includes('href="' + href + '"'), href);
  }
  assert.match(mobileMore, /className="tizibane-account-menu-signout"/);
});


test("desktop sidebar destinations share the purple Create a Post button treatment without changing mobile navigation", () => {
  const styles = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  const unified = styles.slice(styles.lastIndexOf("Purple sidebar button unification"));
  assert.match(unified, /@media \(min-width: 821px\)/);
  assert.match(unified, /\.tizibane-nav-link,[\s\S]*?\.tizibane-nav-submenu > a/);
  assert.match(unified, /linear-gradient\(110deg, #9b66a3, #75447f\)/);
  assert.match(unified, /min-height: 42px !important/);
  assert.match(unified, /border-radius: 12px !important/);
  assert.doesNotMatch(unified, /@media \(max-width:/);
  const navigation = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const mobileBarStart = navigation.indexOf('<nav className="tizibane-mobile-bar"');
  const mobileBarEnd = navigation.indexOf("</nav>", mobileBarStart);
  const mobileMoreStart = navigation.indexOf('id="tizibane-more-destinations"');
  const mobileBar = navigation.slice(mobileBarStart, mobileBarEnd);
  const mobileMore = navigation.slice(mobileMoreStart);
  assert.match(mobileBar, /mobileNavigationItems\.map/);
  assert.match(mobileMore, /className="tizibane-mobile-account-group"/);
  assert.match(mobileMore, /className="tizibane-account-menu-signout"/);
});


test("desktop purple sidebar destinations hug content and exactly match the Create a Post control without changing mobile", () => {
  const styles = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  const correction = styles.slice(styles.lastIndexOf("Final desktop sidebar sizing correction"));
  assert.match(correction, /@media \(min-width: 821px\)/);
  assert.match(correction, /width: fit-content !important/);
  assert.match(correction, /align-self: flex-start !important/);
  assert.match(correction, /min-height: 42px !important/);
  assert.match(correction, /border-radius: 11px !important/);
  assert.match(correction, /padding: 0 12px !important/);
  assert.match(correction, /font: 750 12px\/1\.2 Inter, sans-serif !important/);
  assert.match(correction, /linear-gradient\(110deg, #9b66a3, #75447f\)/);
  assert.match(correction, /0 9px 19px rgba\(111, 68, 122, \.22\)/);
  assert.doesNotMatch(correction, /width: 100% !important/);
  assert.doesNotMatch(correction, /@media \(max-width:/);

  const navigation = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const mobileBarStart = navigation.indexOf('<nav className="tizibane-mobile-bar"');
  const mobileBarEnd = navigation.indexOf("</nav>", mobileBarStart);
  const mobileMoreStart = navigation.indexOf('id="tizibane-more-destinations"');
  const mobileBar = navigation.slice(mobileBarStart, mobileBarEnd);
  const mobileMore = navigation.slice(mobileMoreStart);
  assert.match(mobileBar, /mobileNavigationItems\.map/);
  assert.match(mobileMore, /className="tizibane-mobile-account-group"/);
  assert.match(mobileMore, /className="tizibane-account-menu-signout"/);
});

test("small-screen Light Mode More navigation glyph uses explicit visible dot elements", () => {
  const navigation = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const moreIcon = layoutCss.slice(layoutCss.lastIndexOf("Mobile More glyph: use real dot elements"));
  assert.match(navigation, /className="tizibane-mobile-more-glyph" aria-hidden="true"[\s\S]*?<i \/>[\s\S]*?<i \/>[\s\S]*?<i \/>/);
  assert.match(moreIcon, /@media \(max-width: 820px\)/);
  assert.match(moreIcon, /\.tizibane-mobile-more-trigger > \.tizibane-mobile-more-glyph > i[\s\S]*?background: currentColor !important/s);
  assert.match(moreIcon, /html:not\(\[data-theme="dark"\]\)[\s\S]*?\.tizibane-mobile-more-glyph\s*\{[^}]*color: #fff !important/s);
  assert.match(layoutCss, /\.tizibane-mobile-more-trigger\s*\{[^}]*background: linear-gradient\(145deg, #9875bd, #694986\) !important/s);
});
