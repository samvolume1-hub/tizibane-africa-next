import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const postcss = require("postcss");
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const css = readFileSync(resolve(root, "src/app/approved-palette-overrides.css"), "utf8");
const layout = readFileSync(resolve(root, "src/app/layout.tsx"), "utf8");

test("approved palette stylesheet parses and loads last", () => {
  const parsed = postcss.parse(css, { from: "src/app/approved-palette-overrides.css" });
  assert.ok(parsed.nodes.length > 0);
  assert.ok(layout.indexOf('import "./approved-palette-overrides.css";') > layout.indexOf('import "./middle-content-button-sculpting.css";'));
});

test("palette overrides stay within the authenticated app and leave the active call surface alone", () => {
  const parsed = postcss.parse(css);
  parsed.walkRules(rule => {
    for (const selector of rule.selectors) {
      assert.match(selector, /\.app-layout/, "Unscoped selector: " + selector);
    }
  });
  assert.match(css, /body\.tizibane-call-active/);
  assert.doesNotMatch(css, /\.auth-wrap|\.auth-card|\.login-page|\.landing-page/);
});

test("light palette follows the calm pink-lavender-blue reference and avoids harsh white or deep purple surfaces", () => {
  assert.match(css, /--tz-page-light:\s*#f8f1f5/);
  assert.match(css, /--tz-pink-light:\s*#eedce8/);
  assert.match(css, /--tz-lavender-light:\s*#e5deef/);
  assert.match(css, /--tz-blue-light:\s*#e1ebf4/);
  assert.doesNotMatch(css, /background(?:-color)?\s*:\s*#(?:ffffff|fff)\b/i);
  assert.doesNotMatch(css, /#(?:100b18|1a1024|120b1b|342044|291735|68408b|48265f)/i);
});

test("Dark Mode derives the same non-text palette by exactly 15 percent", () => {
  assert.match(css, /85%\s*,\s*#000\s*15%/);
  assert.match(css, /--tz-page:\s*color-mix\(in srgb, var\(--tz-page-light\) 85%, #000 15%\)/);
  assert.match(css, /--tz-surface:\s*color-mix\(in srgb, var\(--tz-surface-light\) 85%, #000 15%\)/);
  assert.match(css, /--tz-border:\s*color-mix\(in srgb, var\(--tz-border-light\) 85%, #000 15%\)/);
  assert.match(css, /--tz-text:\s*#ffffff/);
  assert.match(css, /--tz-muted:\s*#ffffff/);
  assert.doesNotMatch(css, /#(?:100b18|1a1024|120b1b|342044|291735|68408b|48265f)/i);
});

test("sections, cards, tabs and buttons use soft rounded surfaces and embossed depth", () => {
  assert.match(css, /border-radius:\s*20px\s*!important/);
  assert.match(css, /border-radius:\s*16px\s*!important/);
  assert.match(css, /--tz-shadow-raised:/);
  assert.match(css, /box-shadow:\s*var\(--tz-shadow-raised\)\s*!important/);
  assert.match(css, /nav\[aria-label="Main navigation"\]/);
  assert.match(css, /nav\[aria-label="Mobile navigation"\]/);
  assert.match(css, /aria-current="page"/);
});

test("the final palette removes old background images and plum fills from app surfaces", () => {
  assert.match(css, /background-image:\s*none\s*!important/);
  assert.match(css, /\.app-layout \.app-content/);
  assert.match(css, /\.topbar/);
  assert.match(css, /\.reference-right-rail/);
  assert.doesNotMatch(css, /background:\s*linear-gradient\([^)]*#(?:21142d|281733|1c1226|342044|68408b)/i);
});

test("Welcome and Sign-in backgrounds use the same approved palette without layout changes", () => {\n  assert.match(css, /body main\\.tizibane-landing/);\n  assert.match(css, /body \\.auth-wrap\\.login-page/);\n  assert.match(css, /html\\[data-theme="dark"\\] body \\.auth-wrap\\.login-page/);\n  assert.match(css, /color-mix\\(in srgb,#f4edf3 85%,#000 15%\\)/);\n});\n\ntest("photos, video, avatars and call UI are preserved", () => {
  assert.match(css, /:is\(img,video,canvas,iframe,svg/);
  assert.match(css, /body\.tizibane-call-active/);
  assert.doesNotMatch(css, /object-fit\s*:/);
  assert.doesNotMatch(css, /aspect-ratio\s*:/);
});

test("keyboard focus and reduced-motion preferences remain supported", () => {
  assert.match(css, /:focus-visible/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
});
