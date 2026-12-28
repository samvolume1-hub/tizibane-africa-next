import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(path, "utf8");

test("the authenticated Spotlight route mounts the intended hub component", async () => {
  const route = await read("src/app/home/connect/page.tsx");
  assert.match(route, /import\s+\{\s*SpotlightHub\s*\}\s+from\s+["']@\/components\/spotlight-hub["']/);
  assert.match(route, /<SpotlightHub\s*\/>/);
});

test("global stylesheets reference Spotlight only to exclude it from broad overrides", async () => {
  const layout = await read("src/app/layout.tsx");
  const imports = [...layout.matchAll(/import\s+["']\.\/([^"']+\.css)["'];/g)].map((match) => match[1]);
  assert.ok(imports.includes("theme.css"));
  assert.ok(imports.includes("reference-layout.css"));
  assert.ok(imports.includes("text-contrast-overrides.css"));
  for (const file of imports) {
    const css = await read("src/app/" + file);
    const references = (css.match(/#tizibane-spotlight-page/g) ?? []).length;
    const safeExclusions = (css.match(/:not\(:where\(#tizibane-spotlight-page \*\)\)/g) ?? []).length;
    assert.equal(references, safeExclusions, file + " may reference Spotlight only through a neutral-specificity exclusion");
  }
});

test("shared dark-mode typography and card systems defer Spotlight to its component theme", async () => {
  const theme = await read("src/app/theme.css");
  const reference = await read("src/app/reference-layout.css");
  const contrast = await read("src/app/text-contrast-overrides.css");
  assert.ok((theme.match(/:not\(:where\(#tizibane-spotlight-page \*\)\)/g) ?? []).length >= 8);
  assert.ok((reference.match(/:not\(:where\(#tizibane-spotlight-page \*\)\)/g) ?? []).length >= 8);
  assert.ok((contrast.match(/:not\(:where\(#tizibane-spotlight-page \*\)\)/g) ?? []).length >= 1);
});

test("Spotlight has one token-based dark-theme root layer and preserves Light Mode declarations", async () => {
  const hub = await read("src/components/spotlight-hub.module.css");
  const feed = await read("src/components/spotlight-vertical-feed.module.css");
  assert.equal((hub.match(/:global\(html\[data-theme="dark"\]\)\s+\.spotlight\s*\{/g) ?? []).length, 1);
  assert.equal((feed.match(/:global\(html\[data-theme="dark"\]\)\s+\.feed\s*\{/g) ?? []).length, 1);
  assert.match(hub, /\.spotlight\s*\{[^}]*background:#fff/i);
  assert.match(feed, /\.card\s*\{[^}]*background:#eadcf7/i);
  for (const token of ["--tz-surface", "--tz-surface-raised", "--tz-surface-solid", "--tz-border", "--tz-text", "--tz-muted", "--tz-accent-soft", "--tz-shadow"]) {
    assert.ok(hub.includes("var(" + token + ")"), "Spotlight hub must consume " + token);
  }
  for (const token of ["--tz-surface", "--tz-surface-raised", "--tz-border", "--tz-text", "--tz-muted", "--tz-accent-soft", "--tz-shadow"]) {
    assert.ok(feed.includes("var(" + token + ")"), "Spotlight feed must consume " + token);
  }
  assert.doesNotMatch(hub.slice(hub.indexOf(':global(html[data-theme="dark"]) .spotlight {')), /background:\s*#(?:21182a|2a2033|493451)/i);
  assert.doesNotMatch(feed.slice(feed.indexOf(':global(html[data-theme="dark"]) .feed {')), /background:\s*#(?:21182a|2a2033|493451)/i);
});

test("Spotlight dark mode covers the hub, publication panels, inputs, share controls and focus states", async () => {
  const hub = await read("src/components/spotlight-hub.module.css");
  for (const selector of [
    ".reviewSection", ".companySpotlight", ".companyReview", ".communitySpotlight",
    ".communityPick", ".officialFeature", ".officialReviewCard", ".spotlightSharePanel",
    ".embedUnavailable", ".spotlightUploadPreview", ".officialFeatureCopy", ".officialFeatureLink", ".providerActions", ".providerActionDisabled", ".providerActionNote", ".reviewForm input",
    ".inquiryForm textarea", ".spotlightShareUrl", ".submitButton", ".refreshStatus"
  ]) {
    assert.ok(hub.includes(selector), "missing Spotlight hub theme coverage for " + selector);
  }
  assert.match(hub, /:focus-visible/);
});

test("Spotlight dark mode covers feed cards, expanded stories, nested reader, actions and metadata", async () => {
  const feed = await read("src/components/spotlight-vertical-feed.module.css");
  for (const selector of [
    ".card", ".cardTrigger", ".cardCopy", ".expanded", ".storyChoice",
    ".reader", ".readerTopline", ".readerBody", ".topicActions", ".storyMeta",
    ".topicLabel", ".toggle", ".navButton", ".notificationsLink", ".readMoreButton"
  ]) {
    assert.ok(feed.includes(selector), "missing Spotlight feed theme coverage for " + selector);
  }
  assert.match(feed, /:focus-visible/);
  const actionMarker = feed.indexOf(".submitLink,.readStory");
  const actionStart = feed.lastIndexOf(':global(html[data-theme="dark"]) .feed :is(', actionMarker);
  assert.notEqual(actionMarker, -1, "missing the dark-mode action-button selector");
  assert.notEqual(actionStart, -1, "missing the dark-mode action-button styling block");
  const actionOpen = feed.indexOf("{", actionStart);
  const actionEnd = feed.indexOf("}", actionOpen);
  const darkActions = feed.slice(actionOpen, actionEnd);
  assert.match(darkActions, /--tz-button-primary-text/);
  assert.match(darkActions, /--tz-button-primary-bottom/);
  assert.match(darkActions, /font-weight: 850/);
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

test("Spotlight mobile carousel sizing and interaction code remain untouched", async () => {
  const source = await read("src/components/spotlight-vertical-feed.tsx");
  const css = await read("src/components/spotlight-vertical-feed.module.css");
  assert.match(source, /data-carousel-step/);
  assert.match(source, /setActive\(frame, \(indices\.get\(frame\) \|\| 0\) \+ direction\)/);
  assert.match(css, /@media\(max-width:640px\)/);
  assert.match(css, /\.imageFrame\{aspect-ratio:16\/10\}/);
  assert.match(css, /\.navButton,\.notificationsLink\{min-height:42px/);
});


test("Spotlight layout refinement improves official and community showcase hierarchy without changing feed carousel code", async () => {
  const hub = await read("src/components/spotlight-hub.module.css");
  const feed = await read("src/components/spotlight-vertical-feed.tsx");
  assert.match(hub, /\.spotlight \.officialFeatureArt\{min-height:clamp\(360px,36vw,520px\)\}/);
  assert.match(hub, /\.spotlight \.communityPicks\{grid-template-columns:repeat\(auto-fit/);
  assert.match(hub, /\.spotlight \.communityPickImages img:only-child/);
  assert.match(hub, /\.spotlight \.spotlightUploadRemove/);
  assert.match(hub, /@media\(max-width:980px\)/);
  assert.match(hub, /@media\(max-width:760px\)/);
  assert.match(hub, /@media\(max-width:560px\)/);
  assert.match(feed, /data-carousel-step/);
  assert.equal((feed.match(/id: "(?:music-reviews|sports-feed|chipata-activities|zambian-politics|learn-trading|business-hub)"/g) ?? []).length, 6);
});


test("a single community Spotlight artwork image expands proportionally without cropping or padding", async () => {
  const hub = await read("src/components/spotlight-hub.module.css");
  assert.ok(hub.includes(".spotlight .communityPickImages img:only-child{grid-column:1/-1;width:100%;height:auto;aspect-ratio:auto;object-fit:contain;padding:0}"));
});
