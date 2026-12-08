import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(path, "utf8");

test("Spotlight dark mode is owned by its component styles, not conflicting global overrides", async () => {
  const globalTheme = await read("src/app/theme.css");
  const contrast = await read("src/app/text-contrast-overrides.css");
  assert.doesNotMatch(globalTheme, /#tizibane-spotlight-page/, "legacy high-specificity Spotlight overrides must be removed from global theme CSS");
  assert.doesNotMatch(contrast, /body\s+#tizibane-spotlight-page\s+\[class\*=/, "legacy Spotlight-only contrast overrides must be removed");
  assert.match(contrast, /:not\(#tizibane-spotlight-page \*\)/, "the app-wide white-text rule must explicitly exclude Spotlight descendants");
});

test("the authenticated Spotlight route renders the themed component inside the app layout", async () => {
  const route = await read("src/app/home/connect/page.tsx");
  const hub = await read("src/components/spotlight-hub.tsx");
  assert.match(route, /<main className="app-layout">[\s\S]*<div className="app-content">[\s\S]*<SpotlightHub\s*\/>/);
  assert.match(hub, /<div className=\{styles\.spotlight\} id="tizibane-spotlight-page">/);
});

test("Spotlight hub uses one explicit dark palette for its root and publication surfaces", async () => {
  const css = await read("src/components/spotlight-hub.module.css");
  assert.match(css, /:global\(html\[data-theme="dark"\]\) \.spotlight\s*\{[\s\S]*?background:\s*#21182a\s*!important/i);
  assert.match(css, /\.spotlight :is\([\s\S]*?background:\s*#2a2033\s*!important/i);
  assert.match(css, /color:\s*#ffffff\s*!important/i);
  assert.match(css, /color:\s*#e0d3e9\s*!important/i);
  assert.match(css, /background:\s*#493451\s*!important/i);
  assert.match(css, /border-color:\s*#806493\s*!important/i);
  assert.doesNotMatch(css, /var\(--tz-(?:surface|surface-raised|surface-solid|border|text|muted|accent-soft|shadow)\)/, "duplicate token-based dark rules must not compete with the explicit Spotlight palette");
});

test("Spotlight upload previews and form controls remain legible in dark mode", async () => {
  const css = await read("src/components/spotlight-hub.module.css");
  assert.match(css, /\.spotlight \.spotlightUploadPreview\s*\{[^}]*background:\s*#2a2033/i);
  assert.match(css, /\.spotlight \.spotlightUploadPreview span\s*\{[^}]*color:\s*#ffffff/i);
  assert.match(css, /\.inquiryForm textarea/);
  assert.match(css, /\.spotlightShareUrl/);
});

test("Spotlight feed cards, story reader, and topic controls use the explicit dark palette", async () => {
  const css = await read("src/components/spotlight-vertical-feed.module.css");
  assert.match(css, /:global\(html\[data-theme="dark"\]\) \.feed\s*\{/);
  assert.match(css, /background:\s*#2a2033\s*!important/i);
  assert.match(css, /background:\s*#241a2e\s*!important/i);
  assert.match(css, /color:\s*#ffffff\s*!important/i);
  assert.match(css, /color:\s*#e0d3e9\s*!important/i);
  assert.match(css, /background:\s*#493451\s*!important/i);
  assert.match(css, /border-color:\s*#806493\s*!important/i);
  assert.doesNotMatch(css, /var\(--tz-(?:surface|surface-raised|border|text|muted|accent-soft|shadow)\)/, "duplicate token-based dark rules must be removed");
});

test("all six existing Spotlight topics and carousel motion modes remain unchanged", async () => {
  const source = await read("src/components/spotlight-vertical-feed.tsx");
  const expected = [
    ["music-reviews", "Music Reviews", "fade"],
    ["sports-feed", "Sports Feed", "slide"],
    ["chipata-activities", "Chipata Activities", "rise"],
    ["zambian-politics", "Zambian Politics", "reveal"],
    ["learn-trading", "Learn Online Trading", "zoom"],
    ["business-hub", "Business Hub", "drift"],
  ];
  for (const [id, label, motion] of expected) {
    assert.ok(source.includes('id: "' + id + '", motion: "' + motion + '", label: "' + label + '"'), "missing topic " + label);
  }
  assert.equal((source.match(/id: "(?:music-reviews|sports-feed|chipata-activities|zambian-politics|learn-trading|business-hub)"/g) ?? []).length, 6);
});

test("Spotlight small-phone carousel geometry and interaction remain unchanged", async () => {
  const css = await read("src/components/spotlight-vertical-feed.module.css");
  const source = await read("src/components/spotlight-vertical-feed.tsx");
  assert.match(css, /@media\s*\(max-width:\s*640px\)[\s\S]*?\.imageFrame\[data-carousel-style\]\s*\{[^}]*aspect-ratio:\s*16\/10/i);
  assert.match(source, /pointerdown|pointerup|data-carousel-step/);
  assert.match(source, /prefers-reduced-motion/);
});
