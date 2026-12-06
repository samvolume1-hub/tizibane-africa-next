import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const css = readFileSync(resolve(root, "src/app/reference-social-gui.css"), "utf8");
const palette = readFileSync(resolve(root, "src/app/approved-palette-overrides.css"), "utf8");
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

test("Unified Liquid Glass theme is the active app theme and leaves Welcome/Login outside scope", () => {
  const layout = readFileSync(resolve(root, "src/app/layout.tsx"), "utf8");
  const theme = readFileSync(resolve(root, "src/app/liquid-glass-theme.css"), "utf8");
  assert.match(layout, /liquid-glass-theme\.css/);
  assert.doesNotMatch(layout, /soft-3d-lavender\.css|approved-palette-overrides\.css/);
  assert.match(theme, /\.app-layout/);
  assert.doesNotMatch(theme, /\.tizibane-landing|\.login-page|\.auth-page/);
});

test("Light Mode uses the soft lavender-blue-pink glass surfaces and readable dark text", () => {
  const theme = readFileSync(resolve(root, "src/app/liquid-glass-theme.css"), "utf8");
  assert.match(theme, /--tz-page:\s*#f5e4e9/);
  assert.match(theme, /--tz-page-blue:\s*#eee8f5/);
  assert.match(theme, /--tz-page-pink:\s*#f6dce4/);
  assert.match(theme, /--tz-text:\s*#30252b/);
  assert.match(theme, /backdrop-filter:\s*blur\(18px\)/);
});

test("Dark Mode follows the independent luminous blue-violet-pink glass reference", () => {
  const theme = readFileSync(resolve(root, "src/app/liquid-glass-theme.css"), "utf8");
  assert.match(theme, /html\[data-theme="dark"\] body:not\(\.tizibane-call-active\) \.app-layout/);
  assert.match(theme, /--tz-page:\s*#8492dc/);
  assert.match(theme, /--tz-page-blue:\s*#6683d5/);
  assert.match(theme, /--tz-page-pink:\s*#bd8cdd/);
  assert.match(theme, /backdrop-filter:\s*blur\(22px\)/);
  assert.match(theme, /rgba\(248,238,255,\.66\)/);
  assert.match(theme, /--tz-text:\s*#fff/);
  assert.doesNotMatch(theme, /color-mix\(in srgb,[^)]*#000 15%/);
});

test("821–900px tablet retains navigation, feed/story workspace, and overview rail", () => {
  const tabletStart = css.lastIndexOf("@media (min-width: 821px) and (max-width: 900px)");
  assert.notEqual(tabletStart, -1, "Narrow-tablet breakpoint is missing");
  const tablet = css.slice(tabletStart);
  assert.match(tablet, /grid-template-columns:\s*140px minmax\(0,\s*1fr\) 180px/);
  assert.match(tablet, /\.reference-right-rail\s*\{[^}]*display:\s*grid/s);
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


test("Home story tiles and spotlight navigate to the matching story card", () => {
  assert.match(home, /href={`\/home\/stories#story-\$\{story\.id\}`}/);
  assert.match(stories, /id={`story-\$\{story\.id\}`}/);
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


test("Home recommendations are member discovery, not group promotion", () => {
  assert.match(home, /People you may know/);
  assert.match(home, /href="\/home\/people"/);
  assert.match(home, /reference-person-suggestion/);
  assert.match(home, /const excludedSuggestionIds = new Set/);
  assert.match(home, /acceptedConnectionIds/);
  assert.match(home, /pendingConnectionIds/);
  assert.match(home, /followedIds/);
  assert.match(home, /\.\.\.mutedMemberIds, \.\.\.blockedIds/);
  assert.doesNotMatch(home, /reference-rail-heading"><h2>Suggested for you<\/h2><Link href="\/home\/groups"/);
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


test("Reference theme uses the shared DM Sans and Manrope interface typography", () => {
  const layout = readFileSync(resolve(root, "src/app/layout.tsx"), "utf8");
  const theme = readFileSync(resolve(root, "src/app/liquid-glass-theme.css"), "utf8");
  assert.match(layout, /family=DM\+Sans:wght@400;500;600;700/);
  assert.match(layout, /family=Manrope:wght@400;500;600;700;800/);
  assert.doesNotMatch(layout, /family=Inter:|family=Lora:/);
  assert.match(theme, /font-family: 'DM Sans', sans-serif/);
  assert.match(theme, /font-family:'Manrope',sans-serif/);
});

test("Light Mode uses blush-pink glass and Dark Mode uses luminous periwinkle glass", () => {
  const theme = readFileSync(resolve(root, "src/app/liquid-glass-theme.css"), "utf8");
  assert.match(theme, /linear-gradient\(135deg, #f4d4dd 0%, #f2ddeb 48%, #efc5d2 100%\)/);
  assert.match(theme, /linear-gradient\(135deg, #aab9f4 0%, #8fa7ef 46%, #c0b2f1 100%\)/);
  assert.match(theme, /background: rgba\(222, 225, 255, \.20\)/);
  assert.match(theme, /backdrop-filter: blur\(24px\)/);
});

test("reference theme remains scoped to authenticated app and excludes active Jitsi calls", () => {
  const theme = readFileSync(resolve(root, "src/app/liquid-glass-theme.css"), "utf8");
  assert.doesNotMatch(theme, /\.tizibane-landing|\.login-page|\.auth-page/);
  assert.match(theme, /body:not\(\.tizibane-call-active\)/);
  assert.match(theme, /\.app-layout/);
});
