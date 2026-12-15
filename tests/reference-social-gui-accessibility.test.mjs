import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const css = readFileSync(resolve(root, "src/app/reference-social-gui.css"), "utf8");
const layoutCss = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
const home = readFileSync(resolve(root, "src/app/home/page.tsx"), "utf8");
const homeOpportunityRail = readFileSync(resolve(root, "src/components/home-opportunity-rail.tsx"), "utf8");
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

test("small-screen mobile navigation retains four destinations and hides duplicate toolbar More", () => {
  const mobileMore = layoutCss.slice(layoutCss.indexOf("/* Four-item mobile navigation"), layoutCss.indexOf("/* Desktop-only hierarchy"));
  assert.match(mobileMore, /@media \(max-width: 820px\)/);
  assert.match(mobileMore, /grid-template-columns: repeat\(4, minmax\(0, 1fr\)\) !important/);
  assert.match(mobileMore, /\.tizibane-shell-topbar \.tizibane-shell-more\s*\{[^}]*display: none !important/s);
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
  assert.match(css, /body \.app-layout-home\s*\{[^}]*background:\s*var\(--tz-page\)/s);
  assert.match(css, /\.app-layout-home > \.app-main\s*\{[^}]*background:\s*var\(--tz-page\)/s);
  assert.doesNotMatch(css, /background:\s*#(?:f1eef8|f7f5fc|100b19)\s*;/i);
});


test("landscape navigation changes are scoped to the reference Home layout", () => {
  assert.doesNotMatch(navigationCss, /@media\s*\(orientation:\s*landscape\)[\s\S]*:global\(\.app-layout\):has\(> \.sidebar\)/);
  assert.match(css, /@media\s*\(orientation:\s*landscape\)[\s\S]*body \.app-layout-home/);
});


test("Activity discovery rail keeps concise group and upcoming headings", () => {
  assert.match(homeOpportunityRail, /<h2>Groups<\/h2>/);
  assert.match(homeOpportunityRail, /featuredGroups\.map\(/);
  assert.match(homeOpportunityRail, /href="\/home\/groups"/);
  assert.match(homeOpportunityRail, /<h2>Upcoming<\/h2>/);
  assert.match(homeOpportunityRail, /THE TIZIBANE SPIRIT/);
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


test("Home Feed removes the Overview metrics while retaining live community discovery and activity rails", () => {
  const home = readFileSync(resolve(root, "src/app/home/page.tsx"), "utf8");
  const dashboard = readFileSync(resolve(root, "src/app/home/bolt-dashboard.module.css"), "utf8");
  assert.ok(home.includes("dashboardStyles.hero"));
  assert.ok(home.includes("Connect and grow."));
  assert.ok(home.includes("dashboardStyles.newFaces"));
  assert.ok(home.includes("DISCOVER"));
  assert.ok(home.includes('id="community-feed"'));
  assert.ok(home.includes('href="/home/people"'));
  assert.ok(homeOpportunityRail.includes('href="/home/groups"'));
  assert.ok(homeOpportunityRail.includes('href="/home/events"'));
  assert.equal(home.includes("acceptedConnectionIds.length"), false);
  assert.equal(home.includes("<h2>Overview</h2>"), false);
  assert.ok(homeOpportunityRail.includes("upcomingEvents.length"));
  assert.ok(dashboard.includes(':global(html[data-theme="dark"])'));
  assert.ok(dashboard.includes("@media (max-width: 680px)"));
  assert.ok(dashboard.includes("prefers-reduced-motion: reduce"));
});

test("notifications use readable high-contrast text and actions in both themes", () => {
  const layout = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  assert.match(layout, /\.app-layout\.notifications-page \.notification-copy p[\s\S]*?color:\s*#30243a !important/);
  assert.match(layout, /\.app-layout\.notifications-page \.notification-copy span[\s\S]*?color:\s*#62536d/);
  assert.match(layout, /\.app-layout\.notifications-page \.notification-copy \.text-action[\s\S]*?background:\s*linear-gradient\(145deg,var\(--tz-button-secondary-top\),var\(--tz-button-secondary-bg\)\)/);
  assert.match(layout, /html\[data-theme="dark"\][\s\S]*\.app-layout\.notifications-page \.notification-copy p[\s\S]*?color:\s*#f7f0fb !important/);
  assert.match(layout, /html\[data-theme="dark"\][\s\S]*\.app-layout\.notifications-page \.notification-copy \.text-action[\s\S]*?background:\s*linear-gradient\(145deg,var\(--tz-button-secondary-top\),var\(--tz-button-secondary-bg\)\)/);
  assert.match(layout, /html\[data-theme="dark"\] body \.app-layout\.notifications-page \.notification-card[\s\S]*?background:\s*linear-gradient\(145deg,[^;]+\) !important/);
  assert.match(layout, /html\[data-theme="dark"\] body \.app-layout\.notifications-page \.notification-card\.notification-unread[\s\S]*?background:\s*linear-gradient\(145deg,[^;]+\) !important/);
  assert.match(layout, /\.app-layout \.app-content \.notification-card[\s\S]*?background:[^;]+!important/);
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
test("post composer contains no explanatory or safety helper copy and keeps native browser spellcheck", () => {
  assert.doesNotMatch(home, /Spelling suggestions are available|never silently autocorrects|Keep personal information safe and report anything concerning|composer-guidance|post-caption-help|Aim for 1 MB per photo/);
  assert.match(home, /<PostCaptionField\s*\/>/);
  const captionField = readFileSync(resolve(root, "src/components/post-caption-field.tsx"), "utf8");
  assert.match(captionField, /<textarea[\s\S]*?id="post-body"[\s\S]*?name="body"/);
  assert.ok(captionField.includes("maxLength={4000}"));
  assert.match(captionField, /value\.length >= 3500/);
  assert.match(captionField, /value\.length >= 3800/);
  assert.match(captionField, /is-near-limit/);
  assert.match(captionField, /is-limit/);
  assert.match(captionField, /\{value\.length\}\/4000/);
  assert.match(captionField, /spellCheck=\{true\}/);
  const uploadForm = readFileSync(resolve(root, "src/components/compressed-image-form.tsx"), "utf8");
  assert.doesNotMatch(uploadForm, /Photos are checked and optimized before upload|selected ·/);
  assert.match(uploadForm, /\{message && <p className="image-compression-status"/);
  assert.match(layoutCss, /reference-activity-composer-form[\s\S]*?gap:\s*8px 10px/);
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
  const buttonPalette = readFileSync(resolve(root, "src/app/global-button-system.css"), "utf8");
  assert.match(dropdownCss, /html\[data-theme="dark"\][\s\S]*?tz-menu-viewport-positioned[\s\S]*?background:\s*var\(--tz-button-menu-bg\)/);
  assert.match(buttonPalette, /html\[data-theme="dark"\]\s*\{[^}]*--tz-button-menu-bg:\s*rgba\(79, 62, 101, \.42\)/);
  assert.match(buttonPalette, /html\[data-theme="dark"\]\s*\{[^}]*--tz-button-menu-text:\s*#f4edf9/);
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
  assert.match(toolbar, /html\[data-theme="dark"\][\s\S]*\.tizibane-shell-theme[\s\S]*?linear-gradient\(145deg,var\(--tz-button-secondary-top\),var\(--tz-button-secondary-bg\)\)/);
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
  assert.match(coverFix, /padding: 3px 7px !important/);
  assert.match(coverFix, /border-radius: 5px !important/);
  assert.match(coverFix, /background: rgba\(22, 25, 43, \.20\) !important/);
  assert.match(coverFix, /backdrop-filter: blur\(5px\) saturate\(125%\) !important/);
  assert.match(coverFix, /font: 650 11\.5px\/1\.05 Inter, sans-serif !important/);
  assert.match(coverFix, /font: 600 7\.5px\/1\.1 Inter, sans-serif !important/);
  assert.doesNotMatch(coverFix, /padding: 8px 13px !important|border-radius: 12px !important|rgba\(18, 22, 51, \.60\)/);
  assert.match(coverFix, /@media \(max-width: 820px\)[\s\S]*?height: 190px !important/);
  assert.match(coverFix, /@media \(max-width: 540px\)[\s\S]*?height: 176px !important/);
  assert.match(coverFix, /background: rgba\(22, 25, 43, \.20\) !important/);
});


test("authenticated desktop sidebar uses the app theme surface while navigation controls remain independent", () => {
  const styles = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  const surface = styles.slice(styles.indexOf("Authenticated desktop sidebar surface"));
  assert.match(surface, /@media \(min-width: 821px\)/);
  assert.match(surface, /background: var\(--tz-surface\) !important/);
  assert.match(surface, /border-right: 1px solid var\(--tz-border\) !important/);
  assert.match(surface, /html\[data-theme="dark"\][\s\S]*?border-right-color: var\(--tz-border\) !important/);
  assert.doesNotMatch(surface.slice(0, surface.indexOf("@media (max-width: 820px)")), /linear-gradient\(/);
  assert.doesNotMatch(styles, /tizibane-sidebar-profile|tizibane-profile-copy|tizibane-profile-destination|tizibane-profile-menu/);
  assert.match(surface, /\.tizibane-sidebar-foot[\s\S]*?border-color: var\(--tz-border\) !important/);
  assert.match(surface, /@media \(max-width: 820px\)[\s\S]*?background: transparent !important/);
  const navGroupStart = styles.indexOf("body .app-layout .tizibane-nav-groups > .tizibane-nav-disclosure-wrap > .tizibane-nav-link");
  const navGroupRules = styles.slice(navGroupStart, styles.indexOf("/* Mobile incoming-call", navGroupStart));
  assert.ok(navGroupStart >= 0, "Desktop navigation actions must be styled at their source");
  assert.match(navGroupRules, /border: 1px solid var\(--tz-button-primary-border\) !important/);
  assert.match(navGroupRules, /background: linear-gradient\(145deg,var\(--tz-button-primary-top\),var\(--tz-button-primary-bottom\)\) !important/);
  assert.match(navGroupRules, /color: var\(--tz-button-primary-text\) !important/);
  assert.doesNotMatch(styles, /Purple sidebar button unification/);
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
    'label: "News"',
    'label: "Premium"',
    'label: "Accounts"',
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
  const desktopRulesStart = layoutCss.indexOf("@media (min-width: 821px)", layoutCss.lastIndexOf("Desktop-only hierarchy"));
  const desktopRulesOpen = layoutCss.indexOf("{", desktopRulesStart);
  let desktopRulesDepth = 1;
  let desktopRulesClose = desktopRulesOpen + 1;
  while (desktopRulesClose < layoutCss.length && desktopRulesDepth > 0) {
    if (layoutCss[desktopRulesClose] === "{") desktopRulesDepth += 1;
    if (layoutCss[desktopRulesClose] === "}") desktopRulesDepth -= 1;
    desktopRulesClose += 1;
  }
  const desktopRules = layoutCss.slice(desktopRulesStart, desktopRulesClose);
  assert.doesNotMatch(desktopRules, /@media \\(max-width:/);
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
    'label: "News"',
    'label: "Premium"',
    'label: "Accounts"',
  ];
  let previous = -1;
  for (const label of labels) {
    const position = desktopSidebar.indexOf(label);
    assert.ok(position > previous, label + " must appear in approved order");
    previous = position;
  }
  assert.match(desktopSidebar, /\.\.\.\(isPlatformAdmin \?/);
  assert.doesNotMatch(desktopSidebar, /label: "Stories"|label: "Events"|label: "Business & Advertising"/);
  const desktopRulesStart = styles.lastIndexOf("Desktop-only hierarchy");
  const desktopRulesEnd = styles.indexOf("Purple sidebar button unification", desktopRulesStart);
  const desktopRules = styles.slice(desktopRulesStart, desktopRulesEnd);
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
  const unifiedStart = styles.lastIndexOf("Purple sidebar button unification");
  const unifiedEnd = styles.indexOf("/* Mobile incoming-call placement", unifiedStart);
  const unified = styles.slice(unifiedStart, unifiedEnd);
  assert.match(unified, /@media \(min-width: 821px\)/);
  assert.match(unified, /\.tizibane-nav-link,[\s\S]*?\.tizibane-nav-submenu > a/);
  assert.match(unified, /\.tizibane-create-post \{\s*background: #402957 !important;/);
  assert.match(unified, /\.tizibane-nav-link,[\s\S]*?background: #402957 !important;/);
  assert.match(unified, /\[aria-current="page"\][\s\S]*?background: #402957 !important;/);
  assert.doesNotMatch(unified, /linear-gradient\(/);
  assert.doesNotMatch(unified, /filter: brightness\(/);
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
  const unificationStart = styles.lastIndexOf("Purple sidebar button unification");
  const sizingStart = styles.lastIndexOf("Final desktop sidebar sizing correction");
  const breathingStart = styles.indexOf("/* Desktop sidebar breathing room", sizingStart);
  const unification = styles.slice(unificationStart, sizingStart);
  const correction = styles.slice(sizingStart, breathingStart);
  assert.ok(unificationStart >= 0 && sizingStart > unificationStart && breathingStart > sizingStart);
  assert.match(unification, /@media \(min-width: 821px\)/);
  assert.match(unification, /\.tizibane-create-post \{\s*background: #402957 !important;/);
  assert.match(unification, /background: #402957 !important/);
  assert.doesNotMatch(unification, /background: linear-gradient|html\[data-theme="dark"\]/);
  assert.match(correction, /@media \(min-width: 821px\)/);
  assert.match(correction, /width: fit-content !important/);
  assert.match(correction, /align-self: flex-start !important/);
  assert.match(correction, /min-height: 42px !important/);
  assert.match(correction, /border-radius: 11px !important/);
  assert.match(correction, /padding: 0 12px !important/);
  assert.match(correction, /font: 750 12px\/1\.2 Inter, sans-serif !important/);
  assert.match(correction, /background: #402957 !important/);
  assert.equal((correction.match(/background: #402957 !important/g) || []).length, 2);
  assert.doesNotMatch(correction, /background: linear-gradient|html\[data-theme="dark"\]/);
  assert.match(correction, /filter: none !important/);
  assert.match(correction, /0 9px 19px rgba\(111, 68, 122, \.22\)/);
  assert.doesNotMatch(correction, /\.app-main|\.app-content|tizibane-shell-topbar \{/);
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

test("small-screen Light Mode More navigation shows only three horizontal black dots", () => {
  const navigation = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const mobileMore = layoutCss.slice(layoutCss.indexOf("/* Four-item mobile navigation"), layoutCss.indexOf("/* Desktop-only hierarchy"));
  assert.match(navigation, /className="tizibane-mobile-more-glyph" aria-hidden="true"[\s\S]*?<i \/>[\s\S]*?<i \/>[\s\S]*?<i \/>/);
  assert.match(mobileMore, /@media \(max-width: 820px\)/);
  assert.match(mobileMore, /html:not\(\[data-theme="dark"\]\)[\s\S]*?\.tizibane-mobile-more-trigger\s*\{[^}]*color: #000 !important/s);
  assert.match(mobileMore, /tizibane-mobile-more-trigger > span:not\(\.tizibane-mobile-more-glyph\)\s*\{[^}]*display: none !important/s);
  assert.match(mobileMore, /\.tizibane-mobile-more-glyph\s*\{[^}]*flex-direction: row !important/s);
  assert.match(mobileMore, /tizibane-mobile-more-glyph > i\s*\{[^}]*background: #000 !important/s);
  assert.doesNotMatch(mobileMore, /border: 1px solid|box-shadow:|linear-gradient/);
});


test("desktop sidebar navigation distributes destinations through the available rail and keeps footer separate", () => {
  const spacingRule = layoutCss.slice(layoutCss.indexOf("/* Desktop sidebar breathing room:"));
  assert.match(spacingRule, /@media \(min-width: 821px\)/);
  assert.match(spacingRule, /\.tizibane-nav-groups\s*\{[^}]*display: flex !important/s);
  assert.match(spacingRule, /flex-direction: column !important/);
  assert.match(spacingRule, /justify-content: flex-start !important/);
  assert.match(spacingRule, /gap: 8px !important/);
  assert.match(spacingRule, /\.tizibane-nav-groups > \*\s*\{[^}]*flex: 0 0 auto !important/s);
  assert.doesNotMatch(spacingRule, /\.tizibane-sidebar-foot\s*\{/);
  assert.match(spacingRule, /Mobile navigation is intentionally untouched/);
});



test("authenticated shell uses selector-compatible classes instead of parent :has() for core layout", () => {
  const rootLayout = readFileSync(resolve(root, "src/app/layout.tsx"), "utf8");
  const homePage = readFileSync(resolve(root, "src/app/home/page.tsx"), "utf8");
  const settingsPage = readFileSync(resolve(root, "src/app/home/settings/page.tsx"), "utf8");
  const shell = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  const social = readFileSync(resolve(root, "src/app/reference-social-gui.css"), "utf8");
  const legacy = readFileSync(resolve(root, "src/app/legacy-webview-layout.css"), "utf8");
  assert.ok(rootLayout.includes('import "./legacy-webview-layout.css";'));
  assert.ok(homePage.includes('className="app-layout app-layout-home"'));
  assert.ok(settingsPage.includes('className="app-layout app-layout-settings"'));
  assert.ok(!shell.includes(":has(> .tizibane-shell-topbar)"));
  assert.ok(!shell.includes(":has(.app-content.settings-page)"));
  assert.ok(!social.includes(":has(.reference-right-rail)"));
  assert.ok(shell.includes("body .app-layout {"));
  assert.ok(social.includes("body .app-layout-home {"));
  assert.ok(legacy.includes("@supports not (display: grid)"));
  assert.ok(legacy.includes("display: flex !important"));
  assert.ok(legacy.includes("@media (max-width: 820px)"));
  assert.ok(legacy.includes("@media (orientation: landscape)"));
});

test("legacy Android WebView receives a flex-based shell without changing modern grid layouts", () => {
  const legacy = readFileSync(resolve(root, "src/app/legacy-webview-layout.css"), "utf8");
  assert.ok(legacy.includes("body .app-layout > .tizibane-shell-topbar"));
  assert.ok(legacy.includes("body .app-layout > .tizibane-sidebar"));
  assert.ok(legacy.includes("body .app-layout > .app-main"));
  assert.ok(legacy.includes("word-break: normal"));
  assert.ok(legacy.includes(".tizibane-mobile-bar"));
  assert.ok(legacy.includes(".tizibane-mobile-more-panel"));
});


test("desktop sidebar theme-surface styles and independent navigation controls survive later global layers", () => {
  const layout = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  const sizing = readFileSync(resolve(root, "src/app/global-control-sizing.css"), "utf8");
  const globalButtons = readFileSync(resolve(root, "src/app/global-button-system.css"), "utf8");
  const lightMode = readFileSync(resolve(root, "src/app/light-mode-consistency.css"), "utf8");
  const rootLayout = readFileSync(resolve(root, "src/app/layout.tsx"), "utf8");

  const themeSidebar = layout.slice(layout.indexOf("Authenticated desktop sidebar surface"));
  const purpleButtons = layout.slice(layout.indexOf("Purple sidebar button unification"));
  const compactButtons = layout.slice(layout.indexOf("Final desktop sidebar sizing correction"));

  assert.ok(themeSidebar.includes("@media (min-width: 821px)"));
  assert.ok(themeSidebar.includes("background: var(--tz-surface) !important"));
  assert.ok(themeSidebar.includes("border-right: 1px solid var(--tz-border) !important"));
  assert.ok(themeSidebar.includes("backdrop-filter: blur(18px) saturate(115%) !important"));
  assert.ok(themeSidebar.includes('html[data-theme="dark"]'));
  assert.ok(purpleButtons.includes("background: #402957 !important"));
  assert.ok(!purpleButtons.includes("linear-gradient("));
  assert.ok(compactButtons.includes("width: fit-content !important"));
  assert.ok(compactButtons.includes(":hover"));
  assert.ok(compactButtons.includes('[aria-current="page"]'));

  assert.ok(!sizing.includes(".tizibane-nav-link"), "Global sizing must not own sidebar destination visuals");
  const darkLegacyBridge = globalButtons.slice(
    globalButtons.indexOf("Legacy navigation needs"),
    globalButtons.indexOf('html:not([data-theme="dark"]) .app-layout .community-nav-section')
  );
  assert.ok(darkLegacyBridge.includes('nav[aria-label="Main navigation"]:not(.tizibane-nav-groups) a'));
  assert.ok(darkLegacyBridge.includes('nav[aria-label="Main navigation"]:not(.tizibane-nav-groups) a[aria-current="page"]'));
  assert.ok(darkLegacyBridge.includes('nav[aria-label="Mobile navigation"] a'));

  const firstLightSidebar = lightMode.slice(
    lightMode.indexOf("The mobile bottom rail keeps its established pale Light Mode surface"),
    lightMode.indexOf("Harmonize recurring content surfaces")
  );
  const laterLightSidebar = lightMode.slice(
    lightMode.indexOf("@media (min-width: 541px) and (max-width: 820px)", lightMode.indexOf("Stronger definition on the glass frame")),
    lightMode.indexOf("More luminous, distinctly separated Liquid Glass content panels")
  );
  assert.ok(firstLightSidebar.includes("@media (min-width: 541px) and (max-width: 820px)"));
  assert.ok(laterLightSidebar.includes(".tizibane-sidebar"));
  assert.ok(laterLightSidebar.includes(".tizibane-nav-link"));
  assert.ok(rootLayout.includes('import "./reference-layout.css";'));
  assert.ok(rootLayout.includes('import "./global-control-sizing.css";'));
});

test("sidebar source repair leaves public authentication pages and mobile navigation markup untouched", () => {
  const rootLayout = readFileSync(resolve(root, "src/app/layout.tsx"), "utf8");
  const navigation = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const layout = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");

  assert.doesNotMatch(rootLayout, /Welcome|Login|login-page|auth-page/);
  assert.ok(navigation.includes('className="tizibane-mobile-bar"'));
  assert.ok(navigation.includes('id="tizibane-more-destinations"'));
  assert.ok(layout.includes("@media (max-width: 820px)"));
  assert.ok(layout.includes(".tizibane-mobile-bar"));
});

test("private conversation empty state is a slim single-line invitation", () => {
  const conversation = readFileSync(resolve(root, "src/components/conversation-live.tsx"), "utf8");
  const globalCss = readFileSync(resolve(root, "src/app/globals.css"), "utf8");
  assert.match(conversation, /<h3>Say hello\.<\/h3><p>Start chatting\.<\/p>/);
  assert.match(globalCss, /\.app-layout \.messages-workspace-live \.message-empty \{[\s\S]*?flex-direction: row;[\s\S]*?min-height: 0;[\s\S]*?padding: 8px 12px;/);
  assert.match(globalCss, /\.app-layout \.messages-workspace-live \.message-empty h3,[\s\S]*?white-space: nowrap;/);
});
