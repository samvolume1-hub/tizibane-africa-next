import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const layout = readFileSync(new URL("../src/app/reference-layout.css", import.meta.url), "utf8");
const navigation = readFileSync(new URL("../src/components/community-navigation.tsx", import.meta.url), "utf8");
const imageForm = readFileSync(new URL("../src/components/compressed-image-form.tsx", import.meta.url), "utf8");

test("mobile bottom navigation uses four columns and keeps My Profile in More", () => {
  const bar = navigation.slice(navigation.indexOf('className="tizibane-mobile-bar"'), navigation.indexOf('id="tizibane-more-destinations"'));
  const more = navigation.slice(navigation.indexOf('id="tizibane-more-destinations"'));
  assert.match(bar, /tizibane-mobile-more-trigger/);
  assert.doesNotMatch(bar, /href="\/home\/profile"|>Profile</);
  assert.match(more, /href="\/home\/profile"/);
  assert.match(layout, /\.tizibane-mobile-bar[\s\S]*?grid-template-columns:\s*repeat\(4,/);
});

test("mobile Report popover opens above its trigger and above adjacent feed cards", () => {
  assert.match(layout, /\.post-card:has\(\.report-control:has\(\.report-menu-popover\)\)[\s\S]*?z-index: 8400 !important/);
  assert.match(layout, /\.report-control:has\(\.report-menu-popover\)[\s\S]*?z-index: 8500 !important/);
  assert.match(layout, /\.report-menu-popover\s*\{\s*top: auto !important;\s*bottom: calc\(100% \+ 8px\) !important/);
});

test("report dialog overlays sticky header and fixed mobile navigation with a viewport-safe height", () => {
  assert.match(layout, /\.report-dialog-backdrop\s*\{[\s\S]*?z-index: 10000 !important/);
  assert.match(layout, /\.report-dialog\s*\{[\s\S]*?max-height: min\(84dvh, 720px\) !important/);
  assert.match(layout, /env\(safe-area-inset-bottom, 0px\)/);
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

test("small-screen More control keeps a purple raised surface and high-contrast visible glyph in both themes", () => {
  const mobileMore = layout.slice(layout.lastIndexOf("/* Four-item mobile navigation: Home, Discover, Spotlight, More. */"));
  assert.match(mobileMore, /@media \(max-width: 820px\)/);
  assert.match(mobileMore, /\.tizibane-mobile-more-trigger\s*\{[\s\S]*?background: linear-gradient\(145deg, #9875bd, #694986\) !important/);
  assert.match(mobileMore, /\.tizibane-mobile-more-trigger svg\s*\{[\s\S]*?stroke: currentColor !important/);
  assert.match(mobileMore, /html\[data-theme="dark"\][\s\S]*?\.tizibane-mobile-more-trigger\s*\{[\s\S]*?background: linear-gradient\(145deg, #8d70bd, #59447f\) !important/);
  assert.match(mobileMore, /\.tizibane-mobile-more-trigger\[aria-expanded="true"\]/);
  assert.doesNotMatch(mobileMore, /@media \(min-width: 821px\)/);
});

test("phone landscape keeps the incoming-call alert clear of the unchanged desktop sidebar", () => {
  assert.match(layout, /@media \(orientation: landscape\) and \(max-height: 500px\) and \(pointer: coarse\) and \(min-width: 821px\)/);
  const landscape = layout.slice(layout.lastIndexOf("@media (orientation: landscape) and (max-height: 500px)"));
  assert.match(landscape, /body \.tizibane-incoming-call-notification/);
  assert.match(landscape, /right: max\(12px, env\(safe-area-inset-right, 0px\)\) !important/);
  assert.match(landscape, /bottom: max\(8px, env\(safe-area-inset-bottom, 0px\)\) !important/);
  assert.match(landscape, /width: min\(360px, calc\(100vw - 320px\)\) !important/);
  assert.doesNotMatch(landscape, /tizibane-mobile-bar|tizibane-sidebar\s*\{/);
});

test("mobile incoming-call alert sits above the floating navigation and respects device safe areas", () => {
  const listener = readFileSync(new URL("../src/components/notification-sound-listener.tsx", import.meta.url), "utf8");
  assert.match(listener, /import \{ createPortal \} from "react-dom"/);
  assert.match(listener, /portalReady && incomingCall\?\.showOverlay && createPortal\(/);
  assert.match(listener, /\), document\.body\)\}/);
  assert.match(listener, /className="tizibane-incoming-call-notification"/);
  assert.match(listener, /onClick={openIncomingCall}/);
  assert.ok(listener.includes("onClick={() => void declineIncomingCall()}"));
  assert.match(layout, /@media \(max-width: 820px\)\s*\{[\s\S]*?\.tizibane-incoming-call-notification\s*\{[\s\S]*?z-index: 2300 !important/);
  assert.match(layout, /\.tizibane-incoming-call-notification\s*\{[\s\S]*?bottom: calc\(70px \+ max\(8px, env\(safe-area-inset-bottom, 0px\)\)\) !important/);
  assert.match(layout, /padding-bottom: calc\(90px \+ env\(safe-area-inset-bottom, 0px\)\) !important/);
});
