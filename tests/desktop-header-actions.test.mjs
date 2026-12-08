import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const layout = readFileSync(new URL("../src/app/reference-layout.css", import.meta.url), "utf8");
const navigation = readFileSync(new URL("../src/components/community-navigation.tsx", import.meta.url), "utf8");
const responsive = readFileSync(new URL("../src/app/responsive-navigation-actions.css", import.meta.url), "utf8");
const postMenu = readFileSync(new URL("../src/components/content-more-menu.tsx", import.meta.url), "utf8");
const postMenuCss = readFileSync(new URL("../src/app/home/post-more-menu.module.css", import.meta.url), "utf8");

test("desktop header removes only the redundant topbar More control", () => {
  assert.match(layout, /@media \(min-width: 821px\)[\s\S]*?\.tizibane-shell-actions > \.tizibane-shell-more\s*\{\s*display: none !important/);
  assert.match(navigation, /className="tizibane-shell-more"/);
  assert.match(layout, /\.tizibane-mobile-more-trigger/);
});

test("the existing mobile header More control remains visible and functional", () => {
  assert.match(navigation, /aria-label="More destinations"/);
  assert.match(layout, /@media \(max-width: 820px\)[\s\S]*?\.tizibane-shell-more\s*\{\s*display: inline-flex/);
});

test("theme toggle keeps the active mode label visible on desktop, tablet and phone", () => {
  assert.match(navigation, /className="tizibane-shell-theme-label" aria-live="polite"/);
  assert.match(navigation, /theme === "dark" \? "DARK MODE" : "LIGHT MODE"/);
  assert.match(responsive, /\.tizibane-shell-theme-label\s*\{\s*display: block !important/);
  assert.match(responsive, /@media \(max-width: 820px\)[\s\S]*?\.tizibane-shell-theme-label\s*\{[\s\S]*?display: block !important/);
  assert.match(responsive, /@media \(max-width: 380px\)[\s\S]*?\.tizibane-shell-theme-label\s*\{[\s\S]*?font-size: 7px/);
  assert.match(responsive, /html\[data-theme="dark"\][\s\S]*?\.tizibane-shell-theme-label/);
  assert.doesNotMatch(responsive, /\.tizibane-shell-theme-label\s*\{\s*display: none/);
  assert.doesNotMatch(layout, /\.tizibane-shell-theme::after\s*\{\s*content:/);
});

test("navigation overflow is visibly named More while post overflow is named Post actions", () => {
  assert.match(navigation, /className="tizibane-shell-more-label">More</);
  assert.match(responsive, /\.tizibane-shell-more-label/);
  assert.match(responsive, /\.tizibane-shell-more\s*\{[\s\S]*?flex: 0 0 auto !important;[\s\S]*?width: auto !important/);
  assert.match(postMenu, /aria-label="Post actions" title="Post actions"/);
  assert.match(postMenu, /className="content-more-label">Post actions</);
  assert.match(postMenuCss, /\.content-more-label/);
  assert.match(postMenuCss, /min-height: 44px/);
});
