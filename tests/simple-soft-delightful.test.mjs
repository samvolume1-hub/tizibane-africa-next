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

test("the canonical authenticated-surface stylesheet parses and loads after legacy styles", () => {
  const parsed = postcss.parse(css, { from: "src/app/approved-palette-overrides.css" });
  assert.ok(parsed.nodes.length > 0);
  assert.ok(layout.indexOf('import "./approved-palette-overrides.css";') > layout.indexOf('import "./middle-content-button-sculpting.css";'));
});

test("every palette selector is scoped to authenticated content only", () => {
  const parsed = postcss.parse(css);
  parsed.walkRules(rule => {
    for (const selector of rule.selectors) {
      assert.match(selector, /\.app-layout\s+\.app-content/, "Selector escapes authenticated content: " + selector);
      assert.doesNotMatch(selector, /tizibane-landing|auth-wrap|login-page|\.topbar|reference-right-rail/);
    }
  });
  assert.doesNotMatch(css, /\.app-layout\s*>\s*\.app-main|(^|\\n)\\s*(?:html|body|:root)\\s*\\{/);
});

test("Light Mode uses the approved soft blush, lavender and blue reference values", () => {
  assert.match(css, /--tz-surface-light:\s*#f4edf3/);
  assert.match(css, /--tz-pink-light:\s*#eedce8/);
  assert.match(css, /--tz-lavender-light:\s*#e5deef/);
  assert.match(css, /--tz-blue-light:\s*#e1ebf4/);
  assert.doesNotMatch(css, /background(?:-color)?\s*:\s*#(?:ffffff|fff)\b/i);
});

test("Dark Mode derives each shared non-text surface and border at exactly 85 percent", () => {
  assert.match(css, /color-mix\(in srgb, var\(--tz-surface-light\) 85%, #000 15%\)/);
  assert.match(css, /color-mix\(in srgb, var\(--tz-raised-light\) 85%, #000 15%\)/);
  assert.match(css, /color-mix\(in srgb, var\(--tz-border-light\) 85%, #000 15%\)/);
  assert.ok(css.includes("--tz-border-light: #887b92"));
  assert.ok(css.includes("--tz-muted: #58545d"));
  assert.doesNotMatch(css, /--tz-text\s*:\s*#fff/i);
  assert.doesNotMatch(css, /--tz-muted\s*:\s*#fff/i);
});

test("cards share one rounded surface rule and fields share the same tokens", () => {
  assert.match(css, /border-radius:\s*20px/);
  assert.match(css, /background:\s*var\(--tz-raised\)\s*!important/);
  assert.match(css, /border-radius:\s*14px/);
  assert.match(css, /background:\s*var\(--tz-surface\)\s*!important/);
  assert.doesNotMatch(css, /nav\[aria-label=|aria-current=|button:not\(/);
});

test("the canonical stylesheet does not override the locked app canvas or public auth pages", () => {
  assert.doesNotMatch(css, /tizibane-landing|auth-wrap|login-page|\.app-layout\s*>\s*\.app-main/);
  assert.doesNotMatch(css, /background:\s*var\(--tz-page\)/);
});

test("text and muted labels remain readable on both 15-percent surface treatments", () => {
  const darken15 = hex => "#" + [1, 3, 5].map(index =>
    Math.round(parseInt(hex.slice(index, index + 2), 16) * 0.85).toString(16).padStart(2, "0")
  ).join("");
  const luminance = hex => {
    const rgb = [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16) / 255);
    const linear = rgb.map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  };
  const contrast = (foreground, background) => {
    const a = luminance(foreground), b = luminance(background);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  };
  for (const surface of ["#f4edf3", "#f6eff5"]) {
    assert.ok(contrast("#302d35", surface) >= 4.5);
    assert.ok(contrast("#68636d", surface) >= 4.5);
    assert.ok(contrast("#302d35", darken15(surface)) >= 4.5);
    assert.ok(contrast("#58545d", darken15(surface)) >= 4.5);
    assert.ok(contrast(darken15("#887b92"), darken15(surface)) >= 3);\n    assert.ok(contrast(darken15("#887b92"), darken15(surface)) >= 3);
  }
});

test("media remains native and keyboard focus and reduced motion are preserved", () => {
  assert.match(css, /:is\(img, video, canvas, iframe, svg\)/);
  assert.doesNotMatch(css, /object-fit\s*:|aspect-ratio\s*:/);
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
  }
});
