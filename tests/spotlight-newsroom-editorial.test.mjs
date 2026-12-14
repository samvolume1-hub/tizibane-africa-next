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
