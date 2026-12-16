import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const layout = readFileSync(new URL("../src/app/reference-layout.css", import.meta.url), "utf8");
const navigation = readFileSync(new URL("../src/components/community-navigation.tsx", import.meta.url), "utf8");
const imageForm = readFileSync(new URL("../src/components/compressed-image-form.tsx", import.meta.url), "utf8");

test("mobile bottom navigation keeps its four-column layout and My Profile in More", () => {
  const bar = navigation.slice(navigation.indexOf('className="tizibane-mobile-bar"'), navigation.indexOf('id="tizibane-more-destinations"'));
  const more = navigation.slice(navigation.indexOf('id="tizibane-more-destinations"'));
  assert.match(bar, /tizibane-mobile-more-trigger/);
  assert.doesNotMatch(bar, /href="\/home\/profile"|>Profile</);
  assert.match(more, /href="\/home\/profile"/);
  assert.match(layout, /\.tizibane-mobile-bar[\s\S]*?grid-template-columns:\s*repeat\(4,/);
});

test("image compression status occupies the full composer width and wraps normally on mobile", () => {
  assert.match(imageForm, /className="image-compression-status"/);
  assert.match(layout, /\.reference-activity-composer-form > \.image-compression-status\s*\{[\s\S]*?grid-column: 1 \/ -1 !important/);
  assert.match(layout, /\.reference-activity-composer-form > \.image-compression-status\s*\{[\s\S]*?word-break: normal !important/);
});

test("narrow composer controls can wrap without forcing horizontal overflow", () => {
  assert.match(layout, /\.reference-activity-composer-form:focus-within \.composer-bottom,[\s\S]*?flex-wrap: wrap !important/);
  assert.match(layout, /\.reference-activity-composer-form:focus-within \.composer-options\s*\{[\s\S]*?flex-wrap: wrap !important/);
  assert.match(layout, /\.community-home-page \.reference-activity-composer-form > \*\s*\{\s*min-width: 0 !important/);
});

test("mobile More keeps the approved flat icon-only treatment without changing dark-theme contrast", () => {
  const mobileMoreStart = layout.lastIndexOf("/* Four-item mobile navigation: Home, Discover, Spotlight, More. */");
  const mobileMoreEnd = layout.indexOf("/* Desktop-only hierarchy", mobileMoreStart);
  const mobileMore = layout.slice(mobileMoreStart, mobileMoreEnd);
  assert.match(mobileMore, /@media \(max-width: 820px\)/);
  assert.match(mobileMore, /html:not\(\[data-theme="dark"\]\) body \.app-layout \.tizibane-mobile-more-trigger/);
  assert.match(mobileMore, /-webkit-text-fill-color: #000 !important/);
  assert.match(mobileMore, /\.tizibane-mobile-more-trigger > \.tizibane-mobile-more-glyph/);
  assert.match(mobileMore, /background: #000 !important/);
  assert.match(mobileMore, /body \.app-layout \.tizibane-mobile-more-trigger > \.tizibane-mobile-more-glyph > i \{[\s\S]*?background: #000 !important/);
  assert.match(layout, /html\[data-theme="dark"\] \.tizibane-mobile-more-trigger \{ color: #c5b3d1; \}/);
  assert.doesNotMatch(mobileMore, /background: linear-gradient\(145deg, #9875bd, #694986\)/);
  assert.doesNotMatch(mobileMore, /@media \(min-width: 821px\)/);
});

test("phone landscape keeps the incoming-call alert clear of the unchanged desktop sidebar", () => {
  assert.match(layout, /@media \(orientation: landscape\) and \(max-height: 500px\) and \(pointer: coarse\) and \(min-width: 821px\)/);
  const landscapeStart = layout.lastIndexOf("@media (orientation: landscape) and (max-height: 500px)");
  const nextSection = layout.indexOf("\n/*", landscapeStart);
  const landscape = layout.slice(landscapeStart, nextSection < 0 ? undefined : nextSection);
  assert.match(landscape, /body \.tizibane-incoming-call-notification/);
  assert.match(landscape, /right: max\(12px, env\(safe-area-inset-right, 0px\)\) !important/);
  assert.match(landscape, /bottom: max\(8px, env\(safe-area-inset-bottom, 0px\)\) !important/);
  assert.match(landscape, /width: min\(360px, calc\(100vw - 320px\)\) !important/);
  assert.doesNotMatch(landscape, /tizibane-mobile-bar|tizibane-sidebar\s*\{/);
});

test("mobile incoming-call alert is portaled to the viewport and preserves both call actions", () => {
  const listener = readFileSync(new URL("../src/components/notification-sound-listener.tsx", import.meta.url), "utf8");
  assert.match(listener, /import \{ createPortal \} from "react-dom"/);
  assert.match(listener, /portalReady && incomingCall\?\.showOverlay && createPortal\(/);
  assert.match(listener, /\), document\.body\)\}/);
  assert.match(listener, /className="tizibane-incoming-call-notification"/);
  assert.ok(listener.includes("getBoundingClientRect().top"));
  assert.ok(listener.includes("navigationHeight + 12"));
  assert.ok(listener.includes("new ResizeObserver(updateCallPosition)"));
  assert.ok(listener.includes('window.addEventListener("orientationchange", updateCallPosition)'));
  assert.ok(listener.includes('window.visualViewport?.addEventListener("resize", updateCallPosition)'));
  assert.ok(listener.includes("bottom: callOverlayBottom"));
  assert.ok(listener.includes("maxHeight: `calc(100dvh - ${callOverlayBottom}px - 16px)`"));
  assert.match(listener, /onClick=\{openIncomingCall\}/);
  assert.ok(listener.includes("onClick={() => void declineIncomingCall()}"));
});

test("mobile incoming-call alert clears the fixed navigation and device safe area", () => {
  const mobileStart = layout.lastIndexOf("@media (max-width: 820px)", layout.indexOf("/* Phone landscape:"));
  const landscapeStart = layout.indexOf("/* Phone landscape:");
  const mobile = layout.slice(mobileStart, landscapeStart);
  assert.ok(mobileStart >= 0 && landscapeStart > mobileStart, "mobile alert rules must remain in their own breakpoint");
  const alertStart = mobile.indexOf("body .tizibane-incoming-call-notification");
  const alertEnd = mobile.indexOf("}", alertStart);
  const alertRule = mobile.slice(alertStart, alertEnd);
  assert.match(alertRule, /z-index: 2400 !important/);
  const navStart = layout.indexOf("body .app-layout > .tizibane-sidebar {", layout.indexOf("@media (max-width: 820px)"));
  const navEnd = layout.indexOf("}", navStart);
  const navRule = layout.slice(navStart, navEnd);
  assert.match(navRule, /position: fixed/);
  assert.match(navRule, /z-index: 2200/);
  assert.match(navRule, /inset: auto 0 0/);
  assert.ok(navRule.includes("max(6px, env(safe-area-inset-bottom, 0px)"));
  assert.ok(!alertRule.includes("bottom: calc(70px"), "fixed guessed offset must be removed");
  assert.ok(alertRule.includes("overflow-y: auto !important"));
  assert.match(mobile, /padding-bottom: calc\(90px \+ env\(safe-area-inset-bottom, 0px\)\) !important/);
});


test("compact touch layouts cap glass backdrop blur without changing surface styling or desktop rendering", () => {
  const start = layout.lastIndexOf("/* Mobile/tablet glass compositing guard.");
  assert.ok(start >= 0, "mobile/tablet compositing guard must be present at the end of the stylesheet");
  const guard = layout.slice(start);
  assert.match(guard, /@media \(max-width: 1366px\) and \(pointer: coarse\)/);
  assert.match(guard, /-webkit-backdrop-filter: blur\(7px\) saturate\(148%\) !important/);
  assert.match(guard, /backdrop-filter: blur\(7px\) saturate\(148%\) !important/);
  assert.match(guard, /html\[data-theme="dark"\][\s\S]*?backdrop-filter: blur\(8px\) saturate\(158%\) !important/);
  assert.match(guard, /\.post-card[\s\S]*?\.tizibane-mobile-bar/);
  assert.match(guard, /\.reference-topbar[\s\S]*?\.tizibane-sidebar/);
  assert.doesNotMatch(guard, /background\s*:|box-shadow\s*:|border\s*:/, "glass fills, shadows and borders must remain unchanged");
  assert.doesNotMatch(guard, /@media \(min-width: 1025px\)/, "desktop rendering must remain outside this guard");
});
