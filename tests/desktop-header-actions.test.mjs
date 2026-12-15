import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const layout = readFileSync(new URL("../src/app/reference-layout.css", import.meta.url), "utf8");
const navigation = readFileSync(new URL("../src/components/community-navigation.tsx", import.meta.url), "utf8");
const responsive = readFileSync(new URL("../src/app/responsive-navigation-actions.css", import.meta.url), "utf8");
const postMenu = readFileSync(new URL("../src/components/content-more-menu.tsx", import.meta.url), "utf8");
const postMenuCss = readFileSync(new URL("../src/app/home/post-more-menu.module.css", import.meta.url), "utf8");

test("More is removed from the header and placed in the four-item mobile bar", () => {
  const header = navigation.slice(navigation.indexOf("<header"), navigation.indexOf("</header>"));
  const mobileBarStart = navigation.indexOf('className="tizibane-mobile-bar"');
  const mobileBarEnd = navigation.indexOf('id="tizibane-more-destinations"', mobileBarStart);
  const mobileBar = navigation.slice(mobileBarStart, mobileBarEnd);
  assert.doesNotMatch(header, /tizibane-shell-more/);
  assert.match(mobileBar, /tizibane-mobile-more-trigger/);
  assert.match(mobileBar, /aria-label="More destinations"/);
  assert.match(mobileBar, /aria-controls="tizibane-more-destinations"/);
  assert.match(layout, /\.tizibane-mobile-more-trigger/);
  assert.match(layout, /grid-template-columns:\s*repeat\(4,/);
});

test("the More destination panel remains accessible and functional", () => {
  assert.match(navigation, /id="tizibane-more-destinations" className="tizibane-mobile-more-panel"/);
  assert.match(navigation, /aria-expanded=\{moreOpen\}/);
  assert.match(navigation, /setMoreOpen\(\(value\) => !value\)/);
  assert.match(navigation, /href="\/home\/profile"/);
});

test("theme toggle keeps the active mode label visible on desktop, tablet and phone", () => {
  assert.match(navigation, /className="tizibane-shell-theme-label" aria-live="polite"/);
  assert.match(navigation, /theme === "dark" \? "DARK MODE" : "LIGHT MODE"/);
  assert.match(responsive, /\.tizibane-shell-theme-label\s*\{\s*display: block !important/);
  assert.match(responsive, /@media \(max-width: 820px\)[\s\S]*?\.tizibane-shell-theme-label\s*\{[\s\S]*?display: block !important/);
  assert.match(responsive, /@media \(max-width: 380px\)[\s\S]*?\.tizibane-shell-theme-label\s*\{[\s\S]*?font-size: 8px/);
  assert.match(responsive, /html\[data-theme="dark"\][\s\S]*?\.tizibane-shell-theme-label/);
  assert.doesNotMatch(responsive, /\.tizibane-shell-theme-label\s*\{\s*display: none/);
  assert.doesNotMatch(layout, /\.tizibane-shell-theme::after\s*\{\s*content:/);
  assert.match(layout, /\.tizibane-shell-actions \.tizibane-shell-theme > svg\s*\{\s*color: var\(--tz-button-icon-text\) !important;\s*stroke: var\(--tz-button-theme-icon-text\) !important;/);
});

test("navigation overflow is visibly named More while post overflow is named Post actions", () => {
  assert.match(navigation, /className="tizibane-mobile-link tizibane-mobile-more-trigger"/);
  assert.match(navigation, /<span>\{item.label\}<\/span>/);
  assert.match(layout, /\.tizibane-mobile-more-trigger/);
  assert.match(postMenu, /triggerLabel="Post actions"/);
  assert.match(postMenu, /triggerTitle="Post actions"/);
  assert.match(postMenu, /className="content-more-label">Post actions</);
  assert.match(postMenuCss, /\.content-more-label/);
  assert.match(postMenuCss, /min-height: 44px/);
});
