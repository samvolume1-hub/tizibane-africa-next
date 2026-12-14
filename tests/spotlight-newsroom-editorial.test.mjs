import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const cssPath = "src/components/spotlight-vertical-feed.module.css";
const componentPath = "src/components/spotlight-vertical-feed.tsx";

test("newsroom editorial styling is isolated from the protected Spotlight carousel", async () => {
  const css = await readFile(cssPath, "utf8");
  const marker = "/* Editorial newsroom treatment — news list and reading surfaces only.";
  const editorialStart = css.lastIndexOf(marker);
  assert.notEqual(editorialStart, -1, "editorial-only style section must exist");

  const editorialCss = css.slice(editorialStart);
  assert.match(editorialCss, /\.storyList\s*\{/);
  assert.match(editorialCss, /grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(editorialCss, /@media\(max-width:760px\)/);
  assert.match(editorialCss, /data-theme="dark"/);
  assert.match(editorialCss, /prefers-reduced-motion:reduce/);

  for (const protectedSelector of ["imageFrame", "imageSlide", "imageTrack", "carouselHint", "carouselControls", "imageCount"]) {
    assert.equal(editorialCss.includes(protectedSelector), false, "editorial styles must not target " + protectedSelector);
  }
});

test("Spotlight carousel structure and interaction hooks remain present", async () => {
  const component = await readFile(componentPath, "utf8");
  for (const hook of [
    "data-carousel-style={topic.motion}",
    "data-carousel-track",
    "data-carousel-slide",
    "data-carousel-step",
    "Swipe or use arrows to explore",
    "handlePointerUp",
    "handleControlClick",
  ]) {
    assert.ok(component.includes(hook), "protected carousel hook is missing: " + hook);
  }
});

test("news headlines retain accessible in-app story selection and publisher metadata", async () => {
  const component = await readFile(componentPath, "utf8");
  assert.match(component, /className=\{styles\.storyList\}/);
  assert.match(component, /onClick=\{\(\) => openReader\(topic\.id, story\)\}/);
  assert.match(component, /story\.source/);
  assert.match(component, /published\(story\.publishedAt\)/);
  assert.match(component, /className=\{styles\.reader\}/);
});


test("all six Spotlight topics remain represented and carousel hooks stay singular and intact", async () => {
  const component = await readFile(componentPath, "utf8");
  for (const id of ["music-reviews", "sports-feed", "chipata-activities", "zambian-politics", "learn-trading", "business-hub"]) {
    assert.ok(component.includes('id: "' + id + '"'), "missing Spotlight topic: " + id);
  }
  assert.equal((component.match(/data-carousel-style=\{topic\.motion\}/g) || []).length, 1);
  assert.equal((component.match(/data-carousel-step=/g) || []).length, 2);
});

test("empty feeds, missing dates and long headlines have safe presentation and native keyboard access", async () => {
  const component = await readFile(componentPath, "utf8");
  const css = await readFile(cssPath, "utf8");
  assert.match(component, /There are no current publisher stories in this topic yet/);
  assert.match(component, /story\.publishedAt \?/);
  assert.match(component, /<button type="button" className=\{styles\.storyChoice\}/);
  assert.match(css, /overflow-wrap:anywhere/);
  assert.match(css, /grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(css, /@media\(max-width:760px\)/);
});

test("the in-app reader preserves editorial title, publisher/date and original-source hierarchy", async () => {
  const component = await readFile(componentPath, "utf8");
  const css = await readFile(cssPath, "utf8");
  assert.match(component, /aria-labelledby="spotlight-reader-title"/);
  assert.match(component, /reader\.item\.source \|\| "TIZIBANE Spotlight"/);
  assert.match(component, /reader\.item\.articleUrl && <a className=\{styles\.originalSource\}/);
  assert.match(component, /aria-expanded=\{readMore\}/);
  assert.match(css, /\.readerBody h2\{font-family:"Lora"/);
  assert.match(css, /\.readerParagraph\{max-width:72ch/);
  assert.match(css, /data-theme="dark".*readerParagraph/);
});
