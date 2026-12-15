import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const css = await readFile(new URL("../src/app/africa-watermark.css", import.meta.url), "utf8");

test("authenticated app watermark uses the TIZIBANE T artwork in both themes and performance modes", () => {
  assert.match(css, /url\("\/images\/background2\.jpg"\)/);
  assert.doesNotMatch(css, /tizibane-africa-community\.webp/);
  assert.match(css, /data-performance="full"/);
  assert.match(css, /data-performance="lite"/);
  assert.match(css, /data-theme="dark"/);
  assert.match(css, /body:not\(\.tizibane-call-active\) \.app-layout/);
});

test("watermark remains a static background image and does not add animation", () => {
  assert.match(css, /background-repeat: no-repeat/);
  assert.doesNotMatch(css, /animation\s*:/i);
  assert.doesNotMatch(css, /@keyframes/i);
});
