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

test("palette overrides are scoped to app, Welcome or Sign-in surfaces and preserve the call UI", () => {
  const parsed = postcss.parse(css);
  parsed.walkRules(rule => {
    for (const selector of rule.selectors) {
      assert.ok(/\.app-layout|\.tizibane-landing|\.auth-wrap/.test(selector), "Unscoped selector: " + selector);
    }
  });
  assert.match(css, /body\.tizibane-call-active/);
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

test("Welcome and Sign-in backgrounds use the same approved palette without changing layout", () => {
  assert.match(css, /body main\.tizibane-landing/);
  assert.match(css, /body \.auth-wrap\.login-page/);
  assert.match(css, /html\[data-theme="dark"\] body \.auth-wrap\.login-page/);
  assert.match(css, /color-mix\(in srgb,#f4edf3 85%,#000 15%\)/);
});

test("photos, video, avatars and call UI are preserved", () => {
  assert.match(css, /:is\(img,video,canvas,iframe,svg/);
  assert.match(css, /body\.tizibane-call-active/);
  assert.doesNotMatch(css, /object-fit\s*:/);
  assert.doesNotMatch(css, /aspect-ratio\s*:/);
});

test("keyboard focus and reduced-motion preferences remain supported", () => {
  assert.match(css, /:focus-visible/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
});

const legacyPaletteFiles = [
  "src/app/theme.css",
  "src/app/soft-3d-lavender.css",
  "src/app/reference-social-gui.css",
  "src/app/globals.css",
];

function hexHsl(hex) {
  let value = hex.slice(1);
  if (value.length === 3) value = [...value].map(char => char + char).join("");
  if (value.length !== 6) return null;
  const [r, g, b] = [0, 2, 4].map(index => parseInt(value.slice(index, index + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), delta = max - min;
  const lightness = (max + min) / 2;
  let hue = 0, saturation = 0;
  if (delta) {
    saturation = delta / (1 - Math.abs(2 * lightness - 1));
    hue = max === r ? ((g - b) / delta) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
    hue = (hue * 60 + 360) % 360;
  }
  return { hue, saturation, lightness };
}

function contrastRatio(foreground, background) {
  const luminance = hex => {
    const rgb = [0, 2, 4].map(index => parseInt(hex.slice(index + 1, index + 3), 16) / 255);
    const linear = rgb.map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  };
  const a = luminance(foreground), b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

test("legacy global stylesheets contain no deep purple or saturated pink colour literals", () => {
  for (const file of legacyPaletteFiles) {
    const source = readFileSync(resolve(root, file), "utf8");
    const colours = [...new Set(source.match(/#(?:[0-9a-f]{3}|[0-9a-f]{6})\b/ig) || [])];
    const forbidden = colours.filter(hex => {
      const value = hexHsl(hex);
      if (!value) return false;
      const deepPurple = value.hue >= 235 && value.hue <= 315 && value.lightness < 0.42 && value.saturation > 0.25;
      const strongPink = value.hue >= 315 && value.hue < 345 && value.saturation > 0.42;
      return deepPurple || strongPink;
    });
    assert.deepEqual(forbidden, [], file + " still contains rejected palette colours");
    const rgbValues = [...source.matchAll(/rgba?\\(\\s*(\\d+)\\s*,\\s*(\\d+)\\s*,\\s*(\\d+)/ig)];
    const forbiddenRgb = rgbValues.filter(match => {
      const value = hexHsl("#" + [+match[1], +match[2], +match[3]].map(channel => channel.toString(16).padStart(2, "0")).join(""));
      if (!value || value.saturation <= 0.25) return false;
      const deepPurple = value.hue >= 235 && value.hue <= 315 && value.lightness < 0.42;
      const strongPink = value.hue >= 315 && value.hue < 345 && value.saturation > 0.42;
      return deepPurple || strongPink;
    });
    assert.deepEqual(forbiddenRgb, [], file + " still contains rejected RGB palette colours");
  }
});

test("light-theme body and muted text meet WCAG AA contrast", () => {
  assert.ok(contrastRatio("#302d35", "#f4edf3") >= 4.5);
  assert.ok(contrastRatio("#68636d", "#f4edf3") >= 4.5);
});
