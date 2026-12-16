import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const css = await readFile(new URL("../src/app/africa-watermark.css", import.meta.url), "utf8");

test("authenticated app uses one canonical African-pattern image in both themes and performance modes", () => {
  assert.equal((css.match(/url\("\/images\/TIZIBANE%20mian%20background\.jpg"\)/g) ?? []).length, 2);
  assert.doesNotMatch(css, /background2\.jpg|tizibane-africa-community\.webp/);
  assert.match(css, /linear-gradient\(rgba\(255, 248, 250, \.95\), rgba\(255, 248, 250, \.95\)\)/);
  assert.match(css, /linear-gradient\(rgba\(12, 10, 18, \.95\), rgba\(12, 10, 18, \.95\)\)/);
  assert.match(css, /data-performance="full"/);
  assert.match(css, /data-performance="lite"/);
  assert.match(css, /data-theme="dark"/);
  assert.match(css, /body:not\(\.tizibane-call-active\) \.app-layout/);
});

test("Dark Full reveals the African watermark while Dark Ultra Lite keeps its established tint", () => {
  assert.match(css, /html\[data-theme="dark"\]\[data-performance="full"\][\s\S]*?linear-gradient\(rgba\(12, 10, 18, \.82\), rgba\(12, 10, 18, \.82\)\)/);
  assert.match(css, /html\[data-theme="dark"\]:is\(\[data-performance="full"\],\[data-performance="lite"\]\)[\s\S]*?linear-gradient\(rgba\(12, 10, 18, \.95\), rgba\(12, 10, 18, \.95\)\)/);
  assert.match(css, /@media \(max-width: 820px\)/);
});

test("watermark remains static, correctly sized, and excluded from public auth and active calls", () => {
  assert.match(css, /background-repeat: no-repeat/);
  assert.match(css, /background-size: cover, cover/);
  assert.match(css, /body:not\(\.tizibane-call-active\) \.app-layout/);
  assert.doesNotMatch(css, /animation\s*:/i);
  assert.doesNotMatch(css, /@keyframes/i);
});
