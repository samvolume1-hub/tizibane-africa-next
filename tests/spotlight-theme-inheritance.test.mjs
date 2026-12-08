import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(path, "utf8");
const spotlightExclusion = /:where\(:not\(#tizibane-spotlight-page \*\)\)/;

function selectorGroups(css) {
  const groups = [];
  for (const match of css.matchAll(/([^{}]+)\{/g)) {
    const prelude = match[1].replace(/\/\*[\s\S]*?\*\//g, "");
    if (prelude.trimStart().startsWith("@")) continue;
    let start = 0, paren = 0, bracket = 0, quote = null;
    for (let i = 0; i < prelude.length; i++) {
      const c = prelude[i];
      if (quote) { if (c === quote && prelude[i - 1] !== "\\") quote = null; continue; }
      if (c === '"' || c === "'") { quote = c; continue; }
      if (c === "(") paren++;
      else if (c === ")") paren--;
      else if (c === "[") bracket++;
      else if (c === "]") bracket--;
      else if (c === "," && paren === 0 && bracket === 0) {
        groups.push(prelude.slice(start, i).trim());
        start = i + 1;
      }
    }
    groups.push(prelude.slice(start).trim());
  }
  return groups.filter(Boolean);
}

function assertGlobalRulesExcludeSpotlight(css, needle, path) {
  const relevant = selectorGroups(css).filter(selector => selector.includes(needle));
  assert.ok(relevant.length > 0, path + " should retain its existing global rules");
  for (const selector of relevant) {
    assert.match(selector, spotlightExclusion, path + " must exclude Spotlight without raising specificity: " + selector.slice(0, 180));
  }
}

test("global app-content styles leave Spotlight descendants to the page components", async () => {
  for (const path of ["src/app/theme.css","src/app/text-contrast-overrides.css","src/app/middle-content-button-sculpting.css"]) {
    assertGlobalRulesExcludeSpotlight(await read(path), ".app-content", path);
  }
});

test("global control sizing leaves Spotlight controls to the page components", async () => {
  assertGlobalRulesExcludeSpotlight(await read("src/app/global-control-sizing.css"), ".app-layout", "src/app/global-control-sizing.css");
});

test("legacy high-specificity Spotlight overrides are removed from global theme files", async () => {
  const globalTheme = await read("src/app/theme.css");
  const contrast = await read("src/app/text-contrast-overrides.css");
  assert.doesNotMatch(globalTheme, /html\[data-theme="dark"\]\s+#tizibane-spotlight-page/);
  assert.doesNotMatch(contrast, /body\s+#tizibane-spotlight-page\s+\[class\*=/);
});

test("the authenticated Spotlight route renders the themed component inside the app layout", async () => {
  const route = await read("src/app/home/connect/page.tsx");
  const hub = await read("src/components/spotlight-hub.tsx");
  assert.match(route, /<main className="app-layout">[\s\S]*<div className="app-content">[\s\S]*<SpotlightHub\s*\/>/);
  assert.match(hub, /<div className=\{styles\.spotlight\} id="tizibane-spotlight-page">/);
});

test("Spotlight root and containing page canvas use the dark palette", async () => {
  const css = await read("src/components/spotlight-hub.module.css");
  assert.match(css, /:global\(html\[data-theme="dark"\] #tizibane-spotlight-page\)\s*\{[\s\S]*?background:\s*#21182a\s*!important/i);
  assert.match(css, /\.app-content:has\(#tizibane-spotlight-page\)\)\s*\{[\s\S]*?background:\s*#21182a\s*!important/i);
  assert.match(css, /#tizibane-spotlight-page :is\([\s\S]*?background:\s*#2a2033\s*!important/i);
});

test("Spotlight hub uses one explicit dark palette for publication surfaces and controls", async () => {
  const css = await read("src/components/spotlight-hub.module.css");
  assert.match(css, /color:\s*#ffffff\s*!important/i);
  assert.match(css, /color:\s*#e0d3e9\s*!important/i);
  assert.match(css, /background:\s*#493451\s*!important/i);
  assert.match(css, /border-color:\s*#806493\s*!important/i);
  assert.doesNotMatch(css, /var\(--tz-(?:surface|surface-raised|surface-solid|border|text|muted|accent-soft|shadow)\)/);
});

test("Spotlight upload previews and form controls remain legible in dark mode", async () => {
  const css = await read("src/components/spotlight-hub.module.css");
  assert.match(css, /#tizibane-spotlight-page \.spotlightUploadPreview\s*\{[^}]*background:\s*#2a2033/i);
  assert.match(css, /#tizibane-spotlight-page \.spotlightUploadPreview span\s*\{[^}]*color:\s*#ffffff/i);
  assert.match(css, /\.inquiryForm textarea/);
  assert.match(css, /\.spotlightShareUrl/);
});

test("Spotlight feed cards, story reader, and topic controls use the explicit dark palette", async () => {
  const css = await read("src/components/spotlight-vertical-feed.module.css");
  assert.match(css, /:global\(html\[data-theme="dark"\] #tizibane-spotlight-page\) \.feed\s*\{/);
  assert.match(css, /background:\s*#2a2033\s*!important/i);
  assert.match(css, /background:\s*#241a2e\s*!important/i);
  assert.match(css, /color:\s*#ffffff\s*!important/i);
  assert.match(css, /color:\s*#e0d3e9\s*!important/i);
  assert.match(css, /background:\s*#493451\s*!important/i);
  assert.match(css, /border-color:\s*#806493\s*!important/i);
  assert.doesNotMatch(css, /var\(--tz-(?:surface|surface-raised|border|text|muted|accent-soft|shadow)\)/);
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
