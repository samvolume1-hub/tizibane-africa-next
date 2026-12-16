import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const watermarkCss = await readFile(new URL("../src/app/africa-watermark.css", import.meta.url), "utf8");
const performanceCss = await readFile(new URL("../src/app/performance-mode.css", import.meta.url), "utf8");
const notificationsCss = await readFile(new URL("../src/app/home/notifications/notifications.module.css", import.meta.url), "utf8");

const matchNumber = (source, pattern, label) => {
  const match = source.match(pattern);
  assert.ok(match, `Missing ${label}`);
  return Number(match[1]);
};

test("authenticated app renders one independent African artwork layer", () => {
  assert.equal((watermarkCss.match(/url\("\/images\/TIZIBANE%20mian%20background\.jpg"\)/g) ?? []).length, 1);
  assert.match(watermarkCss, /\.app-layout::before[\s\S]*?position: absolute/);
  assert.match(watermarkCss, /\.app-layout::before[\s\S]*?pointer-events: none/);
  assert.match(watermarkCss, /\.app-layout::before[\\s\\S]*?z-index: -1/);\n  assert.match(watermarkCss, /body:not\(\.tizibane-call-active\) \.app-layout/);
  assert.match(watermarkCss, /data-performance="full"/);
  assert.match(watermarkCss, /data-performance="lite"/);
});

test("Dark Full artwork contribution survives the opaque page-surface layer", () => {
  const artworkOpacity = matchNumber(
    watermarkCss,
    /html\[data-theme="dark"\]\[data-performance="full"\][\s\S]*?\.app-layout::before\s*\{[^}]*opacity:\s*([.\d]+)/,
    "Dark Full independent artwork opacity",
  );
  const surfaceAlpha = matchNumber(
    performanceCss,
    /--tz-performance-surface:\s*rgba\(25,\s*35,\s*68,\s*([.\d]+)\)/,
    "Dark Full surface alpha",
  );
  const visibleArtworkContribution = artworkOpacity * (1 - surfaceAlpha);
  assert.ok(
    visibleArtworkContribution >= 0.08,
    `Expected at least 8% artwork contribution through a main surface; got ${(visibleArtworkContribution * 100).toFixed(2)}%`,
  );
  assert.match(performanceCss, /\.welcome,\.story-card/);
});

test("Notifications Dark Full cards and nested panels remain translucent", () => {
  assert.match(notificationsCss, /data-theme="dark"\]\[data-performance="full"\][\s\S]*?--notice-surface:\s*linear-gradient/);
  const cardAlpha = matchNumber(
    notificationsCss,
    /--notice-surface:\s*linear-gradient\([^;]*?rgba\(35,48,105,([.\d]+)\)/,
    "notification card alpha",
  );
  assert.ok(0.32 * (1 - cardAlpha) >= 0.08, "Notification cards must preserve at least 8% of the artwork signal");
  assert.match(notificationsCss, /data-performance="full"[^}]*background: rgba\(26,37,88,\.52\)/);
});

test("Light Mode and Ultra Lite keep their intentionally faint watermark", () => {
  assert.match(watermarkCss, /\.app-layout::before\s*\{[^}]*opacity:\s*\.05/);
  assert.match(watermarkCss, /@media \(max-width: 820px\)/);
  assert.match(watermarkCss, /background-position: center center/);
});

test("watermark remains excluded from active calls and public Welcome/Login", () => {
  assert.match(watermarkCss, /body:not\(\.tizibane-call-active\) \.app-layout/);
  assert.doesNotMatch(watermarkCss, /\.tizibane-call-active\s+\.app-layout/);
});
