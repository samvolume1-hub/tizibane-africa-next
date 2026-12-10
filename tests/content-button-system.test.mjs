import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createRequire } from "node:module";

const root = process.cwd();
const postcss = createRequire(import.meta.url)("postcss");
const css = readFileSync(resolve(root, "src/app/content-button-system.css"), "utf8");
const layout = readFileSync(resolve(root, "src/app/layout.tsx"), "utf8");
const sculptingCssForTest = () => readFileSync(resolve(root, "src/app/middle-content-button-sculpting.css"), "utf8");

test("unified content button system is the final app content style layer", () => {
  assert.match(layout, /import "\.\/content-button-system\.css";/);
  assert.ok(layout.indexOf("./content-button-system.css") > layout.indexOf("./responsive-navigation-actions.css"));
  assert.match(css, /\.app-layout\.app-layout > \.app-main\.app-main > \.app-content\.app-content/);
  assert.match(css, /main\[class\*="publicSpotlightPage"\]/);
});

test("labelled actions use a compact consistent hierarchy", () => {
  assert.match(css, /--tz-content-action-height:\s*30px/);
  assert.match(css, /--tz-content-primary-height:\s*32px/);
  assert.match(css, /--tz-content-tab-height:\s*28px/);
  assert.match(css, /--tz-content-nested-height:\s*26px/);
  assert.match(css, /width: fit-content !important/);
  assert.match(css, /max-width: 100% !important/);
  assert.match(css, /font-size: var\(--tz-content-action-font\) !important/);
});

test("primary, secondary, tertiary, tab, nested and destructive actions remain distinct", () => {
  assert.match(css, /\.btn-primary[\s\S]*?min-height: var\(--tz-content-primary-height\) !important/);
  assert.match(css, /\[data-size="large"\]/);
  assert.match(css, /\.btn-secondary[\s\S]*?min-height: 30px !important;/);
  assert.match(css, /button\.text-action[\s\S]*?min-height: var\(--tz-content-nested-height\) !important/);
  assert.match(css, /\[role="tab"\][\s\S]*?min-height: var\(--tz-content-tab-height\) !important/);
  assert.match(css, /\[role="menu"\][\s\S]*?min-height: var\(--tz-content-nested-height\) !important/);
  assert.match(css, /\[data-destructive="true"\][\s\S]*?min-height: var\(--tz-content-nested-height\) !important/);
  assert.ok(css.includes("[class*=\"dangerButton\"]") && css.includes("[class*=\"secondaryButton\"]"));
  assert.match(css, /confirmActions[\s\S]*?flex: 0 0 auto !important/);
});

test("CSS parses and intentional full-width and card-like controls are preserved", () => {
  const require = createRequire(import.meta.url);
  require("postcss").parse(css);
  for (const selector of ["button[class*=\"submit\"]", "[class*=\"submitButton\"]", "[class*=\"submitLink\"]", "[class*=\"readMoreButton\"]", "[class*=\"premiumButton\"]", ".premium-wide-button", ".premium-contact-seller", ".report-dialog-actions .btn", ".message-composer .btn", ".profile-form-actions .btn", ".reference-rail-action", ".messages-start-link", ".messages-back-to-chats"]) {
    assert.ok(css.includes(selector), "Missing intentional full-width exception: " + selector);
  }
  for (const selector of ["[class*=\"cardTrigger\"]", "[class*=\"storyChoice\"]", "[class*=\"officialCarouselDots\"] button", ".report-dialog", ".tiz-confirm-dialog"]) {
    assert.ok(css.includes(selector), "Missing special-control treatment: " + selector);
  }
});

test("Spotlight and installation CTA links are included even when they are not native buttons", () => {
  for (const selector of ["officialFeatureLink", "providerActions", "platformLinks", "spotlightSharePanel", "spotlightShareTrigger"]) {
    assert.ok(css.includes(selector), "Missing explicit CTA coverage for " + selector);
  }
});

test("icon controls and explicitly full-width actions retain intentional geometry", () => {
  assert.match(css, /\.icon-button[\s\S]*?width: 30px !important/);
  assert.ok(css.includes(".comment-submit-icon") && css.includes(".report-menu-trigger"));
  assert.match(css, /\[data-full-width="true"\][\s\S]*?width: 100% !important/);
  assert.ok(css.includes(".btn-block") && css.includes(".button-block"));
  assert.match(css, /content-more-submenu[\s\S]*?width: 100% !important/);
});

test("touch targets, keyboard focus and reduced motion remain accessible", () => {
  assert.match(css, /@media \(pointer: coarse\), \(max-width: 600px\)[\s\S]*?min-height: 44px !important/);
  for (const selector of [".reference-rail-action", ".messages-start-link", ".messages-back-to-chats", ".messages-open-full", ".messages-new-button", "[class*=\"notificationsLink\"]", "[class*=\"officialCarouselControls\"] button"]) assert.ok(css.includes(selector), "Missing mobile target coverage: " + selector);
  assert.match(css, /:focus-visible[\s\S]*?outline: 2px solid var\(--tz-focus-ring/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
});

test("public auth pages, shell navigation and active calls are outside the button redesign scope", () => {
  assert.match(css, /body:not\(\.tizibane-call-active\)/);
  assert.match(css, /\.app-layout\.app-layout > \.app-main\.app-main > \.app-content\.app-content/);
  assert.doesNotMatch(css, /\.tizibane-sidebar|\.tizibane-shell-topbar|\.login-page|\.welcome-page/);
});


test("mobile dropdown rows keep accessible touch targets after compact desktop sizing", () => {
  const mobileMenuOverride = css.slice(css.indexOf("/* Mobile dropdown rows must retain the shared 44px touch target."));
  assert.match(mobileMenuOverride, /@media \(pointer: coarse\), \(max-width: 820px\)/);
  assert.match(mobileMenuOverride, /\[role="menu"\][\s\S]*?min-height: 44px !important/);
  assert.match(mobileMenuOverride, /padding: 8px 10px !important/);
  assert.match(mobileMenuOverride, /font-size: 12px !important/);
});


test("theme choice cards are excluded from the global action geometry and retain card sizing", () => {
  const themeCss = readFileSync(resolve(root, "src/app/theme.css"), "utf8");
  const baseRule = postcss.parse(css).nodes.find((node) => node.type === "rule" && node.selector.includes("button:not([role=\"switch\"])"));
  assert.ok(baseRule, "Expected the shared labelled-action base selector");
  assert.match(baseRule.selector, /:not\(\.theme-choice-button\)/);
  assert.match(themeCss, /\.theme-choice-button[\s\S]*?min-height:\s*78px/i);
});

test("reaction choices and the reaction disclosure keep their 44px circular controls", () => {
  const sculptingCss = readFileSync(resolve(root, "src/app/middle-content-button-sculpting.css"), "utf8");
  const baseRule = postcss.parse(css).nodes.find((node) => node.type === "rule" && node.selector.includes("button:not([role=\"switch\"])"));
  assert.match(baseRule.selector, /:not\(\.reaction-choice\)/);
  assert.match(baseRule.selector, /:not\(\.reaction-menu > summary\)/);
  assert.match(sculptingCss, /\.reaction-choice[\s\S]*?width:\s*44px !important[\s\S]*?height:\s*44px !important[\s\S]*?border-radius:\s*50% !important/);
  assert.match(sculptingCss, /\.reaction-menu > summary[\s\S]*?width:\s*44px !important[\s\S]*?height:\s*44px !important[\s\S]*?border-radius:\s*50% !important/);
});


test("centre-column sizing no longer re-expands every control to 44px", () => {
  const sculpt = sculptingCssForTest();
  const contract = sculpt.slice(sculpt.indexOf("Unified compact sizing contract"));
  assert.match(contract, /min-height: 30px !important/);
  assert.doesNotMatch(contract, /min-height: 44px !important/);
});

test("mobile compact controls retain 44px hit areas with a smaller visible face", () => {
  assert.match(css, /Mobile: preserve a 44px hit area while painting a compact inner control/);
  assert.match(css, /min-height: 44px !important;[\s\S]*?padding-block: 8px !important;[\s\S]*?background-clip: content-box !important/);
});


test("button saturation is reduced by 40% on surfaces without filtering labels or page content", () => {
  const surfaceRule = css.slice(css.indexOf("/* Button-surface saturation refinement."));
  postcss.parse(surfaceRule);
  assert.match(surfaceRule, /body:not\(\.tizibane-call-active\) \.app-layout/);
  assert.match(surfaceRule, /button:not\(\[role="switch"\]\)/);
  assert.match(surfaceRule, /\.tizibane-nav-link/);
  assert.match(surfaceRule, /backdrop-filter: saturate\(\.6\)/);
  assert.match(surfaceRule, /-webkit-backdrop-filter: saturate\(\.6\)/);
  assert.match(surfaceRule, /z-index: -1/);
  assert.match(surfaceRule, /pointer-events: none/);
  assert.doesNotMatch(surfaceRule, /(^|[;{\s])filter:\s*saturate|color:\s*|text-fill-color|opacity:/);
  assert.match(surfaceRule, /\.reference-top-avatar/);
});
