import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(path, "utf8");
const count = (source, expression) => [...source.matchAll(expression)].length;

test("the authenticated Spotlight destination renders the shared Spotlight hub", async () => {
  const route = await read("src/app/home/connect/page.tsx");
  const hub = await read("src/components/spotlight-hub.tsx");
  assert.match(route, /<SpotlightHub\s*\/>/);
  assert.match(hub, /id="tizibane-spotlight-page"/);
  assert.match(hub, /className=\{styles\.spotlight\}/);
});

test("Spotlight dark-mode ownership is local to its CSS modules, not overridden by global legacy rules", async () => {
  const globalTheme = await read("src/app/theme.css");
  const contrastOverrides = await read("src/app/text-contrast-overrides.css");
  const hub = await read("src/components/spotlight-hub.module.css");
  const feed = await read("src/components/spotlight-vertical-feed.module.css");

  assert.doesNotMatch(globalTheme, /tizibane-spotlight-page|SPOTLIGHT\s*[—-]/i);
  assert.doesNotMatch(contrastOverrides, /#tizibane-spotlight-page/);
  assert.equal(count(hub, /:global\(html\[data-theme="dark"\]\) \.spotlight\s*\{/g), 1,
    "the hub must have one authoritative dark root rule");
  assert.equal(count(feed, /:global\(html\[data-theme="dark"\]\) \.feed\s*\{/g), 1,
    "the feed must have one authoritative dark root rule");
});

test("Spotlight dark surfaces and readable text are defined explicitly without relying on missing app tokens", async () => {
  const hub = await read("src/components/spotlight-hub.module.css");
  const feed = await read("src/components/spotlight-vertical-feed.module.css");
  for (const css of [hub, feed]) {
    assert.match(css, /color:\s*#ffffff\s*!important/i, "primary text and controls must be bright white");
    assert.match(css, /color:\s*#e0d3e9\s*!important/i, "secondary text must remain readable");
    assert.match(css, /background:\s*#493451\s*!important/i, "dark action surfaces must use the dark plum accent");
    assert.match(css, /border-color:\s*#806493\s*!important/i, "dark controls need visible boundaries");
    assert.doesNotMatch(css, /var\(--tz-(?:text|muted|surface|surface-raised|surface-solid|border|accent-soft|accent-strong|shadow)\)/,
      "Spotlight must not depend on app tokens that are not consistently available in dark mode");
  }
  assert.match(hub, /color-scheme:\s*dark/);
  assert.match(feed, /color-scheme:\s*dark/);
  assert.match(hub, /\.spotlight :is\([\s\S]*\.reviewForm label/);
  assert.match(hub, /\.spotlight :is\([\s\S]*\.spotlightSharePanel a/);
  assert.match(hub, /\.statusApproved/);
  assert.match(hub, /\.statusRejected/);
  assert.match(hub, /\.statusPending/);
  assert.match(feed, /\.feed :is\([\s\S]*\.headline/);
  assert.match(feed, /\.feed :is\([\s\S]*\.readMoreButton/);
});

test("Spotlight theme rules apply at every viewport and do not alter small-phone layout rules", async () => {
  const hub = await read("src/components/spotlight-hub.module.css");
  const feed = await read("src/components/spotlight-vertical-feed.module.css");
  for (const [path, css] of [["hub", hub], ["feed", feed]]) {
    const lastMediaRule = css.lastIndexOf("@media");
    const themeRules = css.lastIndexOf(':global(html[data-theme="dark"])');
    assert.ok(themeRules > lastMediaRule, path + " dark theme rules must remain outside viewport-only overrides");
  }
  assert.match(hub, /@media\s*\(max-width:\s*640px\)/);
  assert.match(feed, /@media\s*\(max-width:\s*640px\)/);
});

test("all six existing Spotlight topics and carousel motion modes remain intact", async () => {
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
