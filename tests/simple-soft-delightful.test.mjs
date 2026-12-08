import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const postcss = require("postcss");
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const themePath = "src/app/liquid-glass-theme.css";
const theme = readFileSync(resolve(root, themePath), "utf8");
const layout = readFileSync(resolve(root, "src/app/layout.tsx"), "utf8");

test("the unified Liquid Glass theme parses and loads after the existing app styles", () => {
  const parsed = postcss.parse(theme, { from: themePath });
  assert.ok(parsed.nodes.length > 0);
  const referenceLayout = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  const parsedReferenceLayout = postcss.parse(referenceLayout, { from: "src/app/reference-layout.css" });
  assert.ok(parsedReferenceLayout.nodes.length > 0);
  const imports = [...layout.matchAll(/import ["']\.\/([^"']+\.css)["'];/g)].map(match => match[1]);
  assert.ok(imports.indexOf("liquid-glass-theme.css") < imports.indexOf("reference-layout.css"));
  assert.ok(imports.includes("reference-layout.css"));
  assert.ok(!imports.includes("login-refinement.css"));
  assert.ok(imports.includes("globals.css"));
  assert.ok(imports.includes("reference-social-gui.css"));
  assert.ok(imports.includes("global-button-system.css"));
  assert.ok(imports.includes("middle-content-button-sculpting.css"));
  assert.ok(!imports.includes("approved-palette-overrides.css"));
});

test("theme selectors remain scoped to the authenticated app and outside public Welcome/Login", () => {
  const parsed = postcss.parse(theme);
  parsed.walkRules(rule => {
    for (const selector of rule.selectors) {
      assert.match(selector, /\.app-layout/, "Theme selector escapes authenticated app: " + selector);
      assert.doesNotMatch(selector, /tizibane-landing|login-page|auth-page|auth-wrap/);
      assert.match(selector, /body:not\(\.tizibane-call-active\)/, "Theme selector must exclude active Jitsi call UI: " + selector);
    }
  });
});

test("Light Mode uses the approved white-lavender-pale-blue glass palette", () => {
  const finish = theme.slice(theme.indexOf("Approved Light reference final"));
  for (const token of [
    "--tz-page: #fbf9fd",
    "--tz-page-blue: #edf0fb",
    "--tz-page-pink: #f7edf4",
    "--tz-text: #292436",
    "--tz-accent: #a88bc8",
    "--tz-surface: rgba(255,255,255,.76)"
  ]) assert.ok(finish.includes(token), "Missing Light Mode token: " + token);
  assert.match(finish, /radial-gradient\(ellipse at 12% 10%/);
  assert.match(finish, /backdrop-filter: blur\(18px\) saturate\(122%\)/);
});

test("Dark Mode uses a midnight foundation with luminous blue-violet glass", () => {
  const finish = theme.slice(theme.indexOf("Dark reference:"));
  assert.match(finish, /--tz-page: #080d24/);
  assert.match(finish, /--tz-page-blue: #101d49/);
  assert.match(finish, /--tz-page-pink: #281744/);
  assert.match(finish, /--tz-surface: rgba\(91, 116, 205, \.18\)/);
  assert.match(finish, /linear-gradient\(135deg, #080d24 0%, #101b40 48%, #17102f 100%\)/);
  assert.match(theme, /blur\(16px\) saturate\(130%\)/);
});

test("both themes preserve tactile buttons, glass cards, keyboard focus and reduced-motion support", () => {
  assert.match(theme, /border-radius: 24px/);
  assert.match(theme, /border-radius: 14px/);
  assert.match(theme, /:focus-visible/);
  assert.match(theme, /@media \(prefers-reduced-motion:reduce\)/);
});

test("the theme does not replace responsive layout or navigation geometry", () => {
  assert.doesNotMatch(theme, /grid-template-columns\s*:/);
  assert.doesNotMatch(theme, /display\s*:\s*(?:grid|flex)\s*[;}]/);
  assert.doesNotMatch(theme, /position\s*:\s*(?:fixed|absolute)\s*[;}]/);
});

test("the authenticated GUI uses Lora Bold and Inter with decorative display fonts loaded", () => {
  assert.match(layout, /family=Inter:wght@400;500;600;700;800/);
  assert.match(layout, /family=Lora:wght@700/);
  assert.match(layout, /family=Cormorant\+Garamond:wght@400;500;600;700/);
  assert.match(layout, /family=Great\+Vibes/);
  assert.match(layout, /family=DM\+Sans:wght@400;500;600;700/);
  assert.match(layout, /family=Manrope:wght@400;500;600;700;800/);
  assert.match(theme, /font-family: "Inter", sans-serif/);
  assert.match(theme, /font-family: "Lora", Georgia, serif !important/);
});

test("the approved final Light and Dark palettes are authoritative", () => {
  const light = theme.slice(theme.indexOf("Approved Light reference final"));
  const dark = theme.slice(theme.indexOf("Approved Dark reference final"));
  assert.match(light, /--tz-page: #fbf9fd/);
  assert.match(light, /--tz-page-blue: #edf0fb/);
  assert.match(light, /--tz-page-pink: #f7edf4/);
  assert.match(dark, /--tz-page: #080d24/);
  assert.match(dark, /--tz-page-blue: #101d49/);
  assert.match(dark, /--tz-page-pink: #281744/);
  assert.doesNotMatch(light, /--tz-page: #f0bdc2/);
  assert.doesNotMatch(light, /--tz-page: #fcedf4/);
});

test("realistic glass finish keeps reflective layered surfaces, bevels and legible text at reduced blur", () => {
  assert.match(theme, /border-radius: 24px/);
  assert.match(theme, /border-radius: 14px/);
  assert.match(theme, /blur\(16px\) saturate\(130%\)/);
  assert.match(theme, /--tz-gold: #a694c7/);
  assert.match(theme, /--tz-gold: #b9a8d8/);
  assert.doesNotMatch(theme, /#b88a59|#cba16f|#c98045|#d9a06b/);
  assert.match(theme, /0 1px 0 rgba\(239, 245, 255, \.52\) inset/);
  assert.match(theme, /0 0 24px rgba\(91, 151, 255, \.18\)/);
  assert.match(theme, /color: #edf0ff/);
  assert.match(theme, /:focus-visible/);
});


test("authenticated canvas background and palette tokens are authoritative in both themes", () => {
  const referenceLayout = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  assert.match(referenceLayout, /body \.app-layout:has\(> \.tizibane-shell-topbar\)[\s\S]*?--tz-page: #fbf9fd;[\s\S]*?--tz-page-blue: #edf0fb;[\s\S]*?--tz-page-pink: #f7edf4;/);
  assert.match(referenceLayout, /html\[data-theme="dark"\] body \.app-layout:has\(> \.tizibane-shell-topbar\)[\s\S]*?--tz-page: #080d24;[\s\S]*?--tz-page-blue: #101d49;[\s\S]*?--tz-page-pink: #281744;/);
});

test("the locked Login markup is restored and no Login-only refinement stylesheet is loaded", () => {
  const login = readFileSync(resolve(root, "src/app/login/page.tsx"), "utf8");
  assert.match(login, /<section className="auth-card">/);
  assert.doesNotMatch(login, /aria-labelledby="login-title"|login-signin-form|login-resend-form/);
  assert.doesNotMatch(layout, /login-refinement\.css/);
});


test("sidebar actions are content-sized and My Profile sits at the top of the left panel actions", () => {
  const navigation = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  const sidebarStart = navigation.indexOf('<aside ref={navigationRef}');
  const sidebarEnd = navigation.indexOf('</aside>', sidebarStart);
  const sidebar = navigation.slice(sidebarStart, sidebarEnd);
  const createPosition = sidebar.indexOf('className="tizibane-create-post"');
  const profilePosition = sidebar.indexOf('tizibane-profile-destination');
  const navigationGroupsPosition = sidebar.indexOf('className="tizibane-nav-groups"');
  assert.ok(createPosition >= 0 && profilePosition > createPosition && navigationGroupsPosition > profilePosition);
  assert.doesNotMatch(navigation.slice(navigation.indexOf('<header'), navigation.indexOf('</header>')), /tizibane-shell-avatar/);
  const referenceLayout = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  assert.match(referenceLayout, /\.tizibane-create-post,[\s\S]*?\.tizibane-nav-link[\s\S]*?width: fit-content/);
});

test("Dark Mode gives authenticated interface text a thin realistic shadow without touching public or call screens", () => {
  const referenceLayout = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  assert.ok(referenceLayout.includes('html[data-theme="dark"] body:not(.tizibane-call-active) .app-layout:has(> .tizibane-shell-topbar)'));
  assert.ok(referenceLayout.includes('text-shadow: 0 1px 1.5px rgba(0, 0, 0, .52) !important;'));
  assert.ok(referenceLayout.includes('input, textarea, select'));
  assert.ok(referenceLayout.includes('text-shadow: 0 1px 1.5px rgba(0, 0, 0, .44) !important;'));
  assert.ok(referenceLayout.includes('::placeholder'));
  assert.ok(referenceLayout.includes('text-shadow: 0 1px 1.25px rgba(0, 0, 0, .40) !important;'));
});


test("authenticated buttons use compact reference sizing while mobile touch targets remain comfortable", () => {
  const buttons = readFileSync(resolve(root, "src/app/global-button-system.css"), "utf8");
  const referenceLayout = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  assert.match(buttons, /min-height: 38px;[\s\S]*?padding-block: 8px;[\s\S]*?font-size: 13px;/);
  assert.match(buttons, /@media \(max-width: 600px\)[\s\S]*?min-height: 44px;[\s\S]*?font-size: 12px;/);
  assert.match(referenceLayout, /\.tizibane-create-post \{[\s\S]*?min-height: 42px;[\s\S]*?font-size: 12px;/);
  assert.match(referenceLayout, /\.tizibane-nav-link \{[\s\S]*?min-height: 32px;[\s\S]*?font-size: 12px;/);
});
