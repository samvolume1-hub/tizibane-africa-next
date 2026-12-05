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
      assert.match(selector, /body:not\\(\\.tizibane-call-active\\)/, "Theme selector must exclude active Jitsi call UI: " + selector);
    }
  });
});

test("Light Mode retains the approved soft lavender-blue-pink palette and readable dark text", () => {
  for (const token of [
    "--tz-page: #f0eef6",
    "--tz-page-blue: #e8effb",
    "--tz-page-pink: #f4eaf4",
    "--tz-text: #302b3a",
    "--tz-accent: #79649b"
  ]) assert.ok(theme.includes(token), "Missing Light Mode token: " + token);
  assert.match(theme, /backdrop-filter:\s*blur\(18px\)/);
  assert.match(theme, /0 8px 22px rgba\(76,63,105,\.10\)/);
});

test("Dark Mode derives the same Light Mode surfaces by darkening them exactly 15 percent", () => {
  assert.match(theme, /html\[data-theme="dark"\] \.app-layout/);
  for (const token of [
    "color-mix(in srgb,#f0eef6 85%,#000 15%)",
    "color-mix(in srgb,#e8effb 85%,#000 15%)",
    "color-mix(in srgb,#f4eaf4 85%,#000 15%)",
    "color-mix(in srgb,rgba(255,255,255,.72) 85%,#000 15%)",
    "--tz-text: #fff"
  ]) assert.ok(theme.includes(token), "Missing Dark Mode derivation: " + token);
  assert.doesNotMatch(theme, /saturate\(115%\)/);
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
