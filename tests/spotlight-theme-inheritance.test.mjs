import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(path, "utf8");

test("Spotlight no longer forces a light browser color scheme", async () => {
  const css = await read("src/components/spotlight-hub.module.css");
  assert.doesNotMatch(css, /\.spotlight\s*\{[^}]*color-scheme\s*:\s*light/i);
  assert.match(css, /:global\(html\[data-theme="dark"\]\) \.spotlight\s*\{/);
});

test("Spotlight theme inheritance applies at every viewport, outside responsive layout overrides", async () => {
  const braceDepthAt = (source, end) => {
    let depth = 0;
    for (let index = 0; index < end; index += 1) {
      if (source[index] === "{") depth += 1;
      else if (source[index] === "}") depth -= 1;
    }
    return depth;
  };

  for (const path of ["src/components/spotlight-hub.module.css", "src/components/spotlight-vertical-feed.module.css"]) {
    const css = await read(path);
    const themeRules = [...css.matchAll(/:global\(html\[data-theme="dark"\]\)/g)];
    assert.ok(themeRules.length > 0, path + " must define dark theme rules");
    for (const rule of themeRules) {
      assert.equal(
        braceDepthAt(css, rule.index),
        0,
        path + " dark theme rules must be top-level, not nested inside responsive media queries",
      );
    }
  }
});

test("Spotlight hub surfaces and controls consume shared application theme tokens in dark mode", async () => {
  const css = await read("src/components/spotlight-hub.module.css");
  for (const token of ["--tz-surface", "--tz-surface-raised", "--tz-surface-solid", "--tz-border", "--tz-text", "--tz-muted", "--tz-accent-soft", "--tz-shadow"]) {
    assert.ok(css.includes("var(" + token + ")"), "expected shared token " + token);
  }
  assert.match(css, /\.spotlight :is\([\s\S]*\.officialFeatureCopy/);
  assert.match(css, /\.spotlight :is\([\s\S]*\.reviewForm input/);
});

test("Spotlight feed cards, nested reader and topic controls inherit dark theme tokens", async () => {
  const css = await read("src/components/spotlight-vertical-feed.module.css");
  assert.match(css, /:global\(html\[data-theme="dark"\]\) \.feed/);
  for (const selector of [".card", ".cardCopy", ".expanded", ".topicActions", ".navButton", ".reader", ".storyChoice"]) {
    assert.ok(css.includes(selector), "expected dark-mode coverage for " + selector);
  }
  assert.match(css, /background:\s*var\(--tz-surface-raised\)/);
});

test("all six existing Spotlight topics and their carousel motion modes remain intact", async () => {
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


test("Spotlight phone carousels do not auto-advance or animate, while manual controls remain", async () => {
  const source = await read("src/components/spotlight-vertical-feed.tsx");
  const css = await read("src/components/spotlight-vertical-feed.module.css");
  assert.match(source, /const mobileViewport = window\.matchMedia\("\(max-width: 640px\)"\)/);
  assert.match(source, /const canAutoAdvance = \(\) => !motionPreference\.matches && !mobileViewport\.matches && !document\.hidden/);
  assert.match(source, /const step = \(frame: HTMLElement, direction: -1 \| 1\)/);
  assert.match(source, /data-carousel-step/);
  assert.match(source, /mobileViewport\.addEventListener\("change", handleViewportChange\)/);
  assert.match(css, /@media\(max-width:640px\)\s*\{\s*\.imageSlide\{transition:none!important;will-change:auto\}\s*\}/);
  assert.match(css, /@media\(max-width:640px\)[\s\S]*?\.carouselControls button\{width:40px;height:40px\}/);
  const hubCss = await read("src/components/spotlight-hub.module.css");
  const mobileHubCss = hubCss.slice(hubCss.lastIndexOf("@media (max-width: 640px)"));
  assert.match(mobileHubCss, /\.spotlightSharePanel :is\(a,\s*button\)\s*\{\s*min-height:\s*40px\s*!important;/);
});


test("Spotlight dark-mode text and action labels use explicit high-contrast colours", async () => {
  const hub = await read("src/components/spotlight-hub.module.css");
  const feed = await read("src/components/spotlight-vertical-feed.module.css");
  for (const css of [hub, feed]) {
    assert.match(css, /color:\s*#ffffff\s*!important/i, "primary text and controls must be bright white");
    assert.match(css, /color:\s*#e0d3e9\s*!important/i, "secondary text must remain clearly readable");
    assert.match(css, /background:\s*#493451\s*!important/i, "dark-mode action surfaces must not use pale accent fills");
    assert.match(css, /border-color:\s*#806493\s*!important/i, "dark-mode controls need visible boundaries");
  }
  assert.match(hub, /\.spotlight :is\([\s\S]*\.reviewForm label/);
  assert.match(hub, /\.spotlight :is\([\s\S]*\.spotlightSharePanel a/);
  assert.match(feed, /\.feed :is\([\s\S]*\.headline/);
  assert.match(feed, /\.feed :is\([\s\S]*\.readMoreButton/);
});
