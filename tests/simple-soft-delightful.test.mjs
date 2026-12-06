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
  const imports = [...layout.matchAll(/import ["']\.\/([^"']+\.css)["'];/g)].map(match => match[1]);
  assert.equal(imports.at(-1), "liquid-glass-theme.css");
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

test("Light Mode uses the consolidated blush-pink atmospheric glass palette", () => {
  const finish = theme.slice(theme.indexOf("Consolidated reference-fidelity finish"));
  for (const token of [
    "--tz-page: #f0bdc2",
    "--tz-page-blue: #fcedf4",
    "--tz-page-pink: #ffe3e8",
    "--tz-text: #241b2a",
    "--tz-surface: rgba(255, 255, 255, .66)"
  ]) assert.ok(finish.includes(token), "Missing Light Mode token: " + token);
  assert.match(finish, /radial-gradient\(ellipse at 8% 8%/);
  assert.match(theme, /blur\(14px\) saturate\(118%\)/);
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

test("the authenticated GUI uses the consistent DM Sans and Manrope interface typography", () => {
  assert.match(layout, /family=DM\+Sans:wght@400;500;600;700/);
  assert.match(layout, /family=Manrope:wght@400;500;600;700;800/);
  assert.match(layout, /family=Cormorant\+Garamond:wght@400;500;600/);
  assert.doesNotMatch(layout, /family=Inter:|family=Lora:/);
  assert.match(theme, /font-family: 'DM Sans', sans-serif/);
  assert.match(theme, /font-family:'Manrope',sans-serif/);
  assert.match(theme, /--tz-display-font: 'Cormorant Garamond', Georgia, serif/);
});

test("the consolidated reference layer has one blush Light palette and one midnight Dark palette", () => {
  const finish = theme.slice(theme.indexOf("Consolidated reference-fidelity finish"));
  assert.match(finish, /--tz-page: #f0bdc2/);
  assert.match(finish, /--tz-page-blue: #fcedf4/);
  assert.match(finish, /--tz-page: #080d24/);
  assert.match(finish, /--tz-page-blue: #101d49/);
  assert.doesNotMatch(theme, /--tz-page: #8492dc|--tz-page: #b3bdf9/);
  assert.equal((theme.match(/--tz-page: #080d24/g) || []).length, 1);
});

test("realistic glass finish keeps reflective layered surfaces, bevels and legible text at reduced blur", () => {
  assert.match(theme, /border-radius: 24px/);
  assert.match(theme, /border-radius: 14px/);
  assert.match(theme, /blur\(16px\) saturate\(130%\)/);
  assert.match(theme, /--tz-gold: #c98045/);
  assert.match(theme, /--tz-gold: #d9a06b/);
  assert.match(theme, /--tz-gold: #b88a59/);
  assert.match(theme, /--tz-gold: #cba16f/);
  assert.match(theme, /0 1px 0 rgba\(239, 245, 255, \.52\) inset/);
  assert.match(theme, /0 0 24px rgba\(91, 151, 255, \.18\)/);
  assert.match(theme, /color: #edf0ff/);
  assert.match(theme, /:focus-visible/);
});
