import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const layout = readFileSync(new URL("../src/app/reference-layout.css", import.meta.url), "utf8");
const navigation = readFileSync(new URL("../src/components/community-navigation.tsx", import.meta.url), "utf8");

test("desktop header removes only the redundant topbar More control", () => {
  assert.match(layout, /@media \(min-width: 821px\)[\s\S]*?\.tizibane-shell-actions > \.tizibane-shell-more\s*\{\s*display: none !important/);
  assert.match(navigation, /className="tizibane-shell-more"/);
  assert.match(layout, /\.tizibane-mobile-more-trigger/);
});

test("the existing mobile header More control remains visible and functional", () => {
  assert.match(navigation, /aria-label="More destinations"/);
  assert.match(layout, /@media \(max-width: 820px\)[\s\S]*?\.tizibane-shell-more\s*\{\s*display: inline-flex/);
});

test("theme toggle has a real accessible label for the active mode on desktop only", () => {
  assert.match(navigation, /className="tizibane-shell-theme-label" aria-live="polite"/);
  assert.match(navigation, /theme === "dark" \? "DARK MODE" : "LIGHT MODE"/);
  assert.match(layout, /@media \(min-width: 821px\)[\s\S]*?\.tizibane-shell-theme-label\s*\{[\s\S]*?display: block/);
  assert.match(layout, /@media \(max-width: 820px\)[\s\S]*?\.tizibane-shell-theme-label\s*\{\s*display: none/);
  assert.doesNotMatch(layout, /\.tizibane-shell-theme::after\s*\{\s*content:/);
});
