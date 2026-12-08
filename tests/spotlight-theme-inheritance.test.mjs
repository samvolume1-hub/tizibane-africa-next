import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const read = (path) => readFile(path, "utf8");
const exclusion = /:where\(:not\(#tizibane-spotlight-page \*\)\)/;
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
      if (c === "(") paren++; else if (c === ")") paren--;
      else if (c === "[") bracket++; else if (c === "]") bracket--;
      else if (c === "," && paren === 0 && bracket === 0) { groups.push(prelude.slice(start, i).trim()); start = i + 1; }
    }
    groups.push(prelude.slice(start).trim());
  }
  return groups.filter(Boolean);
}
function assertExcluded(css, needle, path) {
  const selectors = selectorGroups(css).filter(selector => selector.includes(needle) && !selector.includes(":has(#tizibane-spotlight-page)"));
  assert.ok(selectors.length > 0, path + " should retain its global rules");
  for (const selector of selectors) {
    assert.match(selector, exclusion, path + " must exclude Spotlight without changing specificity: " + selector.slice(0, 160));
    assert.doesNotMatch(selector, /\s+:where\(:not\(#tizibane-spotlight-page \*\)\)/, "exclusion must stay in the same compound selector");
  }
}
test("global app-content styles leave Spotlight descendants to page components", async () => {
  for (const path of ["src/app/theme.css","src/app/text-contrast-overrides.css"]) assertExcluded(await read(path), ".app-content", path);
});
test("global control sizing leaves Spotlight controls to page components", async () => {
  assertExcluded(await read("src/app/global-control-sizing.css"), ".app-layout", "src/app/global-control-sizing.css");
});
test("legacy high-specificity Spotlight overrides are removed from global theme files", async () => {
  const theme = await read("src/app/theme.css"), contrast = await read("src/app/text-contrast-overrides.css");
  assert.doesNotMatch(theme, /html\[data-theme="dark"\]\s+#tizibane-spotlight-page/);
  assert.doesNotMatch(contrast, /body\s+#tizibane-spotlight-page\s+\[class\*=/);
  assert.match(theme, /html\[data-theme="dark"\] \.app-layout \.app-content:has\(#tizibane-spotlight-page\)/);
});
test("authenticated Spotlight route renders the themed component inside app layout", async () => {
  const route = await read("src/app/home/connect/page.tsx"), hub = await read("src/components/spotlight-hub.tsx");
  assert.match(route, /<main className="app-layout">[\s\S]*<div className="app-content">[\s\S]*<SpotlightHub\s*\/>/);
  assert.match(hub, /<div className=\{styles\.spotlight\} id="tizibane-spotlight-page">/);
});
test("Spotlight root and containing page canvas use the dark palette", async () => {
  const css = await read("src/components/spotlight-hub.module.css");
  assert.match(css, /:global\(html\[data-theme="dark"\]\) \.spotlight\s*\{[\s\S]*?background:\s*#21182a\s*!important/i);
  const theme = await read("src/app/theme.css");
  assert.match(theme, /html\[data-theme="dark"\] \.app-layout \.app-content:has\(#tizibane-spotlight-page\)\s*\{[\s\S]*?background:\s*#21182a\s*!important/i);
  assert.match(css, /\.spotlight :is\([\s\S]*?background:\s*#2a2033\s*!important/i);
});
test("Spotlight hub uses one explicit dark palette for publication surfaces and controls", async () => {
  const css = await read("src/components/spotlight-hub.module.css");
  for (const pattern of [/color:\s*#ffffff\s*!important/i,/color:\s*#e0d3e9\s*!important/i,/background:\s*#493451\s*!important/i,/border-color:\s*#806493\s*!important/i]) assert.match(css, pattern);
  const isRootSpotlightSelector = selector => {
    const marker = ':global(html[data-theme="dark"]) .spotlight';
    const index = selector.indexOf(marker);
    if (index < 0) return false;
    const rest = selector.slice(index + marker.length);
    return rest.length === 0 || /^\s|^:/.test(rest);
  };
  const genericDarkRules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(rule =>
    rule[1].includes(':global(html[data-theme="dark"])') && !isRootSpotlightSelector(rule[1])
  );
  assert.ok(genericDarkRules.length > 0);
  for (const rule of genericDarkRules) assert.ok(rule[1].includes(":where(:not(#tizibane-spotlight-page *))"));
  const ownedDarkRules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(rule =>
    isRootSpotlightSelector(rule[1])
  );
  assert.ok(ownedDarkRules.length > 0);
  for (const rule of ownedDarkRules) assert.doesNotMatch(rule[2], /var\(--tz-(?:surface|surface-raised|surface-solid|border|text|muted|accent-soft|shadow)\)/);
});
test("Spotlight upload previews and form controls remain legible in dark mode", async () => {
  const css = await read("src/components/spotlight-hub.module.css");
  assert.match(css, /\.spotlight \.spotlightUploadPreview\s*\{[^}]*background:\s*#2a2033/i);
  assert.match(css, /\.spotlight \.spotlightUploadPreview span\s*\{[^}]*color:\s*#ffffff/i);
  assert.match(css, /\.inquiryForm textarea/); assert.match(css, /\.spotlightShareUrl/);
});
test("Spotlight feed cards, story reader, and topic controls use the explicit dark palette", async () => {
  const css = await read("src/components/spotlight-vertical-feed.module.css");
  assert.match(css, /:global\(html\[data-theme="dark"\] #tizibane-spotlight-page\) \.feed\s*\{/);
  for (const pattern of [/background:\s*#2a2033\s*!important/i,/background:\s*#241a2e\s*!important/i,/color:\s*#ffffff\s*!important/i,/color:\s*#e0d3e9\s*!important/i,/background:\s*#493451\s*!important/i,/border-color:\s*#806493\s*!important/i]) assert.match(css, pattern);
  assert.doesNotMatch(css, /var\(--tz-(?:surface|surface-raised|border|text|muted|accent-soft|shadow)\)/);
});
test("all six Spotlight topics and carousel motion modes remain unchanged", async () => {
  const source = await read("src/components/spotlight-vertical-feed.tsx");
  const expected = [["music-reviews","Music Reviews","fade"],["sports-feed","Sports Feed","slide"],["chipata-activities","Chipata Activities","rise"],["zambian-politics","Zambian Politics","reveal"],["learn-trading","Learn Online Trading","zoom"],["business-hub","Business Hub","drift"]];
  for (const [id,label,motion] of expected) assert.ok(source.includes('id: "'+id+'", motion: "'+motion+'", label: "'+label+'"'), "missing "+label);
  assert.equal((source.match(/id: "(?:music-reviews|sports-feed|chipata-activities|zambian-politics|learn-trading|business-hub)"/g) ?? []).length, 6);
});
test("Spotlight small-phone carousel geometry and interaction remain unchanged", async () => {
  const css = await read("src/components/spotlight-vertical-feed.module.css"), source = await read("src/components/spotlight-vertical-feed.tsx");
  assert.match(css, /@media\s*\(max-width:\s*640px\)[\s\S]*?\.imageFrame\[data-carousel-style\]\s*\{[^}]*aspect-ratio:\s*16\/10/i);
  assert.match(source, /pointerdown|pointerup|data-carousel-step/); assert.match(source, /prefers-reduced-motion/);
  const hub = await read("src/components/spotlight-hub.module.css");
  assert.ok(hub.includes("Spotlight owns its control geometry"));
  assert.ok(hub.includes("officialCarouselControls > button"));
  assert.ok(hub.includes("min-height: 44px !important"));
  assert.ok(hub.includes("width: 44px !important"));
  const feed = await read("src/components/spotlight-vertical-feed.module.css");
  assert.ok(feed.includes("Plain anchor actions are not caught"));
  assert.ok(feed.includes(".navButton, .notificationsLink, .premiumButton"));
  assert.ok(feed.includes("min-height: 44px !important"));
});

test("global button paint and sizing rules yield to Spotlight while responsive layout helpers remain", async () => {
  const css = await read("src/app/middle-content-button-sculpting.css");
  const guard = ":where(:not(#tizibane-spotlight-page *))";
  const first = css.indexOf("TIZIBANE — centre-column tactile sculpting.");
  const firstEnd = css.indexOf("{", first);
  assert.ok(first >= 0 && firstEnd > first && css.slice(first, firstEnd).includes(guard));
  const unified = css.indexOf("Unified professional sizing contract");
  const unifiedEnd = css.indexOf("{", unified);
  assert.ok(unified >= 0 && unifiedEnd > unified && css.slice(unified, unifiedEnd).includes(guard));
  const guardCount = (css.match(/:where\(:not\(#tizibane-spotlight-page \*\)\)/g) ?? []).length;
  assert.ok(guardCount >= 4, "button paint, interaction states and unified sizing must all yield to Spotlight");
  assert.ok(css.includes("Long action labels wrap cleanly"));
  assert.ok(css.includes('[class*="topicActions"]'));
  assert.ok(css.includes('[class*="inquiryForm"] > button'));
  assert.ok(css.includes('[class*="submitControls"] > :is(button, a, input[type="submit"])'));
});

test("global button system preserves shared button colours but yields compact width to Spotlight", async () => {
  const css = await read("src/app/global-button-system.css");
  const start = css.indexOf("Compact content-hugging actions across the authenticated workspace.");
  const end = css.indexOf("{", start);
  assert.ok(start >= 0 && end > start);
  assert.ok(css.slice(start, end).includes(":where(:not(#tizibane-spotlight-page *))"));
  assert.ok(css.slice(end, css.indexOf("}", end)).includes("width: fit-content !important"));
  assert.ok(css.includes("var(--tz-button-primary-top)"), "shared app button palette remains active outside Spotlight");
});
