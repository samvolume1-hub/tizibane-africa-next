import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const css = readFileSync(resolve(root, "src/app/global-button-system.css"), "utf8");
const layout = readFileSync(resolve(root, "src/app/layout.tsx"), "utf8");

test("global tactile button stylesheet is loaded after the existing theme and GUI styles", () => {
  assert.ok(layout.indexOf('./global-button-system.css') > layout.indexOf('./reference-social-gui.css'));
});

test("native buttons and legacy input action controls receive the tactile primary finish", () => {
  assert.match(css, /body .app-layout button:not\(:disabled\)/);
  assert.match(css, /input:is\(\[type="button"\],\s*\[type="submit"\],\s*\[type="reset"\]\)/);
  assert.match(css, /--tz-button-shadow-hover/);
});

test("button-like navigation links and topbar icon actions are explicitly covered", () => {
  for (const selector of [
    'nav[aria-label="Main navigation"] a',
    'nav[aria-label="Mobile navigation"] a',
    'nav[aria-label="Additional destinations and page controls"] a',
    '.reference-top-actions > a',
    'a[role="button"]',
    '[role="button"]',
    '.photo-picker',
    '.messages-open-full',
    '.messages-back-to-chats',
    '.reference-story-open',
    '.reference-community-cta a',
    '.reference-add-story',
    'html:not([data-theme="dark"]) .app-layout aside[aria-label="TIZIBANE navigation"] nav[aria-label="Main navigation"] a',
    'html[data-theme="dark"] .app-layout aside[aria-label="TIZIBANE navigation"] nav[aria-label="Main navigation"] a',
  ]) {
    assert.ok(css.includes(selector), `Missing tactile treatment for ${selector}`);
  }
});

test("light and dark button palettes both define readable primary and secondary states", () => {
  assert.match(css, /--tz-button-primary-text:\s*#ffffff/i);
  assert.match(css, /--tz-button-secondary-text:\s*#[0-9a-f]{6}/i);
  assert.match(css, /html\[data-theme="dark"\][\s\S]*--tz-button-primary-top/);
  assert.match(css, /html\[data-theme="dark"\][\s\S]*--tz-button-secondary-bg/);
});

test("secondary, destructive, selected, disabled and keyboard-focus states remain distinct", () => {
  assert.match(css, /\.btn-secondary/);
  assert.match(css, /\.danger-button/);
  assert.match(css, /\[aria-pressed="true"\]/);
  assert.match(css, /\[aria-disabled="true"\]/);
  assert.match(css, /:focus-visible/);
});

test("immersive story controls keep their photo-safe dark colourway with a glossy bevel", () => {
  assert.match(css, /\.reference-stories-page \.immersive-story-heading button/);
  assert.match(css, /\.story-viewer-footer nav a/);
  assert.match(css, /rgba\(73,48,98,\.92\)/);
});

test("the button system does not set app, page, Welcome or Login backgrounds", () => {
  assert.doesNotMatch(css, /(?:^|})\s*(?:html|body)\s*\{[^}]*background\s*:/s);
  assert.doesNotMatch(css, /\.tizibane-landing|\.login-page|\.auth-page/);
});


test("tabs and native checkbox/radio controls receive tactile depth and distinct selected states", () => {
  assert.match(css, /body .app-layout [role="tab"][\s\S]*box-shadow/);
  assert.match(css, /body .app-layout input:is\(\[type="checkbox"\], \[type="radio"\]\)[\s\S]*drop-shadow/);
  assert.match(css, /\[aria-selected="true"\]/);
});

test("legacy destructive action classes retain raised red semantics", () => {
  assert.match(css, /button:is\(\.danger, \.reject, \.delete, \.remove/);
  assert.match(css, /linear-gradient\(145deg, #cf6675, #963244\)/);
});

test("top-bar profile avatar is excluded from CTA styling and remains circular", () => {
  assert.match(css, /\.reference-top-actions > a\.reference-top-avatar/);
  assert.match(css, /border-radius: 50%/);
  assert.match(css, /background-image: none/);
});

test("button-semantic menu controls and mobile targets are covered", () => {
  assert.match(css, /button\[role="menuitem"\]/);
  assert.match(css, /a\[role="menuitem"\]/);
  assert.match(css, /@media \(max-width: 600px\)[\s\S]*\[role="tab"\][\s\S]*min-height: 44px/);
});


test("global button selectors are confined to the authenticated app shell, protecting locked Welcome and Sign-in pages", () => {
  assert.match(css, /body \.app-layout button/);
  assert.match(css, /body \.app-layout input/);
  assert.doesNotMatch(css, /body :is\(button|body button/);
  assert.doesNotMatch(css, /\.tizibane-landing|\.login-page|\.auth-page/);
});

test("state precedence protects disabled and destructive semantics", () => {
  assert.match(css, /State precedence: disabled > destructive > selected > hover > pressed > default/);
  assert.match(css, /\[data-destructive="true"\]/);
  assert.match(css, /\[aria-busy="true"\]/);
});

test("story viewer button selectors are scoped inside the authenticated app shell", () => {
  for (const line of css.split("\n").filter((value) => value.includes(".reference-stories-page"))) {
    assert.ok(line.includes("body .app-layout"), "Unscoped story selector: " + line);
  }
});
test("selector groups are syntactically balanced and role attributes are closed", () => {
  assert.doesNotMatch(css, /\[role="(?:button|menuitem)\](?!")/);
  assert.doesNotMatch(css, /\[role="(?:button|menuitem)\s*,/);
});

test("selected state cannot override disabled or busy controls", () => {
  assert.match(css, /:not\(:disabled\):not\(\[disabled\]\):not\(\[aria-disabled="true"\]\):not\(\[aria-busy="true"\]\)/);
});