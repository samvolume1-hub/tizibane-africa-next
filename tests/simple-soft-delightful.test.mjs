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

test("Light Mode retains the approved soft lavender-blue-pink palette and readable dark text", () => {
  for (const token of [
    "--tz-page: #f5e4e9",
    "--tz-page-blue: #eee8f5",
    "--tz-page-pink: #f6dce4",
    "--tz-text: #30252b",
    "--tz-accent: #d98da8"
  ]) assert.ok(theme.includes(token), "Missing Light Mode token: " + token);
  assert.match(theme, /backdrop-filter:\s*blur\(18px\)/);
  assert.match(theme, /0 8px 22px rgba\(153,91,116,\.12\)/);
});

test("Dark Mode independently reproduces the luminous blue-violet-pink glass reference", () => {
  assert.match(theme, /html\[data-theme="dark"\] body:not\(\.tizibane-call-active\) \.app-layout/);
  for (const token of [
    "--tz-page: #8492dc",
    "--tz-page-blue: #6683d5",
    "--tz-page-pink: #bd8cdd",
    "--tz-surface: rgba(173,185,255,.25)",
    "--tz-border: rgba(235,230,255,.48)",
    "--tz-text: #fff",
    "linear-gradient(135deg,#a4a9ef 0%,#788bd9 46%,#c39be5 100%)"
  ]) assert.ok(theme.includes(token), "Missing Dark Mode reference treatment: " + token);
  assert.doesNotMatch(theme, /color-mix\(in srgb,[^)]*#000 15%/);
});

test("both themes preserve tactile buttons, glass cards, keyboard focus and reduced-motion support", () => {
  assert.match(theme, /\.app-layout :is\(\.btn,button\.btn/);
  assert.match(theme, /box-shadow:0 4px 9px rgba\(72,58,101,\.12\)/);
  assert.match(theme, /border-radius:20px/);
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
  assert.doesNotMatch(layout, /family=Inter:|family=Lora:/);
  assert.match(theme, /font-family: 'DM Sans', sans-serif/);
  assert.match(theme, /font-family:'Manrope',sans-serif/);
});

test("the consolidated reference layer uses blush Light Mode and midnight Dark Mode anchors", () => {
  assert.match(theme, /--tz-page: #f0bdc2/);
  assert.match(theme, /--tz-page-blue: #fcedf4/);
  assert.match(theme, /--tz-page: #080d24/);
  assert.match(theme, /--tz-page-blue: #101d49/);
  assert.doesNotMatch(theme.slice(theme.indexOf("Consolidated reference-fidelity finish")), /--tz-page: #b3bdf9|--tz-page: #8492dc/);
});


test("final Dark Mode override uses a midnight foundation with illuminated blue-violet glass", () => {
  const darkStart = theme.lastIndexOf("/* Dark reference: midnight foundation");
  assert.notEqual(darkStart, -1);
  const finalDark = theme.slice(darkStart);
  assert.match(finalDark, /--tz-page: #080d24/);
  assert.match(finalDark, /--tz-page-blue: #101d49/);
  assert.match(finalDark, /--tz-page-pink: #281744/);
  assert.match(finalDark, /rgba\(91, 119, 255, \.12\)/);
  assert.match(finalDark, /backdrop-filter: blur\(26px\) saturate\(145%\)/);
  assert.match(finalDark, /border: 1px solid rgba\(177, 198, 255, \.38\)/);
});


test("realistic glass finish adds polished bevels, rounded controls and reflective translucent surfaces", () => {
  assert.match(theme, /Realistic glass finish pass/);
  assert.match(theme, /border-radius: 24px/);
  assert.match(theme, /border-radius: 14px/);
  assert.match(theme, /blur\(28px\) saturate\(110%\)/);
  assert.match(theme, /0 1px 0 rgba\(255,255,255,\.78\) inset/);
  assert.match(theme, /0 0 22px rgba\(91, 151, 255, \.16\)/);
  assert.match(theme, /color: #edf0ff/);
  assert.match(theme, /--tz-page: #080d24/);
});
