import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const postcss = require("postcss");
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const css = readFileSync(resolve(root, "src/app/global-button-system.css"), "utf8");
const controlSizingCss = readFileSync(resolve(root, "src/app/global-control-sizing.css"), "utf8");
const dropdownCss = readFileSync(resolve(root, "src/app/dropdown-menu-refinement.css"), "utf8");
const spotlightCss = readFileSync(resolve(root, "src/components/spotlight-hub.module.css"), "utf8");
const controlSizingParsed = postcss.parse(controlSizingCss, { from: "src/app/global-control-sizing.css" });
const guiCss = readFileSync(resolve(root, "src/app/reference-social-gui.css"), "utf8");
const globalStyles = readFileSync(resolve(root, "src/app/globals.css"), "utf8");
const landingStyles = readFileSync(resolve(root, "src/app/landing-page.module.css"), "utf8");
const imageOptimizer = readFileSync(resolve(root, "scripts/optimize-static-images.mjs"), "utf8");
const footerRemovalPages = [
  "src/app/page.tsx",
  "src/app/home/page.tsx",
  "src/app/home/activity/page.tsx",
  "src/app/home/announcements/page.tsx",
  "src/app/home/announcements/manage/page.tsx",
  "src/app/home/profile/page.tsx",
  "src/app/home/stories/page.tsx",
  "src/app/home/connect/page.tsx",
  "src/app/home/premium/page.tsx",
  "src/app/home/premium/admin/page.tsx"
].map((path) => ({ path, content: readFileSync(resolve(root, path), "utf8") }));
const layout = readFileSync(resolve(root, "src/app/layout.tsx"), "utf8");
const parsed = postcss.parse(css, { from: "src/app/global-button-system.css" });

test("stylesheet loads after existing theme and GUI styles", () => {
  assert.ok(layout.indexOf("./global-button-system.css") > layout.indexOf("./reference-social-gui.css"));
  assert.ok(layout.indexOf("./global-control-sizing.css") > layout.indexOf("./admin-accounts-page.css"));
  assert.ok(layout.indexOf("./global-control-sizing.css") < layout.indexOf("./light-mode-consistency.css"));
});


test("global button sizing stylesheet parses and stays inside the authenticated app", () => {
  assert.ok(controlSizingParsed.nodes.length > 0);
  controlSizingParsed.walkRules((rule) => {
    for (const selector of rule.selectors) {
      if (selector === ":root") continue;
      assert.ok(selector.includes(".app-layout"), "Unscoped sizing selector: " + selector);
    }
  });
  assert.match(controlSizingCss, /body:not\(\.tizibane-call-active\)/);
  assert.doesNotMatch(controlSizingCss, /\.login-page|\.auth-page|\.tizibane-landing/);
});

test("global button sizing uses a compact 32px / 36px / 40px control hierarchy", () => {
  assert.match(controlSizingCss, /--tz-control-compact-height:\s*32px/);
  assert.match(controlSizingCss, /--tz-control-standard-height:\s*36px/);
  assert.match(controlSizingCss, /--tz-control-prominent-height:\s*40px/);
  assert.match(controlSizingCss, /\.btn-secondary[\s\S]*?min-height: var\(--tz-control-compact-height\) !important/);
  assert.match(controlSizingCss, /--tz-control-standard-height\) !important/);
  assert.match(controlSizingCss, /--tz-control-prominent-height\) !important/);
  assert.match(controlSizingCss, /font-size: 13px !important/);
  assert.match(controlSizingCss, /font-size: 13px !important/);
});

test("global button sizing preserves full-width opt-in and compact icon geometry", () => {
  assert.match(controlSizingCss, /data-full-width="true"/);
  assert.match(controlSizingCss, /width: 100% !important/);
  assert.match(controlSizingCss, /width: var\(--tz-control-standard-height\) !important/);
  assert.match(controlSizingCss, /width: 18px !important/);
});

test("global sizing has a high-specificity bridge over centre-column legacy dimensions", () => {
  assert.match(controlSizingCss, /\.app-layout\.app-layout > \.app-main\.app-main > \.app-content\.app-content/);
  assert.match(controlSizingCss, /min-height: var\(--tz-control-compact-height\) !important/);
  assert.match(controlSizingCss, /min-height: var\(--tz-control-standard-height\) !important/);
  assert.match(controlSizingCss, /min-height: var\(--tz-control-prominent-height\) !important/);
});

test("global form fields use 46px sizing and consistent 14px Inter entry typography", () => {
  assert.match(controlSizingCss, /height: 46px !important/);
  assert.match(controlSizingCss, /min-height: 46px !important/);
  assert.match(controlSizingCss, /font: 400 14px\/1\.2 Inter, sans-serif !important/);
  assert.match(controlSizingCss, /padding-inline: 14px !important/);
  assert.match(controlSizingCss, /text-align: left !important/);
});

test("all search inputs and shell search bars use 42px height with a shared baseline", () => {
  assert.match(controlSizingCss, /input\[type="search"\]/);
  assert.match(controlSizingCss, /input\[placeholder\*="Search" i\]/);
  assert.match(controlSizingCss, /height: 42px !important/);
  assert.match(controlSizingCss, /\.tizibane-shell-search input/);
  assert.match(controlSizingCss, /height: 100% !important/);
  assert.match(controlSizingCss, /align-items: center !important/);
});

test("placeholder copy uses readable grey, 14px regular Inter in both themes", () => {
  assert.match(controlSizingCss, /--tz-control-placeholder: #6e6682/);
  assert.match(controlSizingCss, /--tz-control-placeholder: #b7bfdf/);
  assert.match(controlSizingCss, /font-size: 14px !important/);
  assert.match(controlSizingCss, /font-weight: 400 !important/);
  assert.match(controlSizingCss, /opacity: 1 !important/);
});

test("tertiary text actions remain flat and distinct from filled secondary buttons", () => {
  assert.match(controlSizingCss, /button\.text-action/);
  assert.match(controlSizingCss, /background: transparent !important/);
  assert.match(controlSizingCss, /box-shadow: none !important/);
  assert.match(controlSizingCss, /text-decoration: underline !important/);
  assert.match(controlSizingCss, /min-height: var\(--tz-control-compact-height\) !important/);
});

test("icon-only actions use 40px controls, 18px glyphs and 44px touch targets", () => {
  assert.match(controlSizingCss, /aria-label\]:has\(svg\)/);
  assert.match(controlSizingCss, /width: 40px !important/);
  assert.match(controlSizingCss, /height: 40px !important/);
  assert.match(controlSizingCss, /width: 18px !important/);
  assert.match(controlSizingCss, /width: 44px !important/);
  assert.match(controlSizingCss, /flex-basis: 44px !important/);
});

test("multiline textareas retain natural height and readable entry spacing", () => {
  assert.match(controlSizingCss, /textarea\s*\{[\s\S]*?padding: 12px 14px !important/);
  assert.doesNotMatch(controlSizingCss, /textarea\s*\{[^}]*height: 46px !important/);
});

test("centre-column icon buttons and full-width opt-ins override legacy width rules", () => {
  assert.match(controlSizingCss, /app-layout\.app-layout > \.app-main\.app-main > \.app-content\.app-content :is\([\s\S]*?\[aria-label\]:has\(svg\)/);
  assert.match(controlSizingCss, /app-content\.app-content :is\([\s\S]*?\)\[data-full-width="true"\]/);
  assert.match(controlSizingCss, /width: 100% !important/);
  assert.match(controlSizingCss, /flex: 0 0 40px !important/);
});

test("centre-column text and icon controls keep 44px touch targets on touch layouts", () => {
  assert.match(controlSizingCss, /@media \(pointer: coarse\), \(max-width: 600px\)[\s\S]*?app-layout\.app-layout > \.app-main\.app-main > \.app-content\.app-content/);
  assert.match(controlSizingCss, /min-height: 44px !important/);
  assert.match(controlSizingCss, /flex-basis: 44px !important/);
});

test("global button sizing preserves 44px touch targets and reduced-motion support", () => {
  assert.match(controlSizingCss, /@media \(pointer: coarse\), \(max-width: 600px\)/);
  assert.match(controlSizingCss, /min-height: 44px !important/);
  assert.match(controlSizingCss, /@media \(prefers-reduced-motion: reduce\)/);
});

test("complete stylesheet parses and contains no trailing selector commas", () => {
  assert.ok(parsed.nodes.length > 0);
  parsed.walkRules((rule) => {
    assert.ok(rule.selector.trim().length > 0);
    assert.doesNotMatch(rule.selector, /,\s*\)/);
  });
});

test("every presentation selector is scoped to the authenticated app shell", () => {
  parsed.walkRules((rule) => {
    for (const selector of rule.selectors) {
      if (selector === ":root" || selector === 'html[data-theme="dark"]') continue;
      assert.ok(selector.includes(".app-layout"), "Unscoped selector: " + selector);
    }
  });
  assert.doesNotMatch(css, /\.tizibane-landing|\.login-page|\.auth-page/);
});

test("generic CTA styling covers semantic actions and delegates navigation to its component styles", () => {
  for (const selector of [
    'button:not([role="switch"]):not([data-control-appearance])',
    '.btn:not([role="switch"]):not(.text-action)',
    'a[role="button"]',
    '[role="button"]',
    '[role="menuitem"]',
    ".reference-top-actions > a:not(.reference-top-avatar)",
    ".messages-open-full",
    ".reference-story-open", ".reference-community-cta a", ".reference-add-story",
    ".mobile-bottom-nav .mobile-more-menu > summary",
    'input:is([type="button"], [type="submit"], [type="reset"])'
  ]) assert.ok(css.includes(selector), "Missing semantic control coverage: " + selector);

  const primary = css.slice(css.indexOf("Primary actions:"), css.indexOf("Secondary actions keep"));
  const secondary = css.slice(css.indexOf("Secondary actions keep"), css.indexOf("Destructive actions remain red"));
  const selected = css.slice(css.indexOf("Selected/current states take priority"), css.indexOf("Hover: lift only"));
  const hover = css.slice(css.indexOf("Hover: lift only"), css.indexOf("Destructive hover remains red"));
  for (const section of [primary, selected, hover]) {
    assert.doesNotMatch(section, /nav\[aria-label="(?:Main navigation|Mobile navigation|More community destinations)"\]/);
  }
  assert.match(css, /button:not\(\[role="switch"\]\):not\(\[data-control-appearance\]\)/);
  assert.match(css, /a\[role="button"\]:not\(\.reference-top-avatar\)/);
  assert.match(css, /\[role="menuitem"\]:not\(\[data-control-appearance\]\):not\(\.danger\)/);
  for (const selector of [".photo-picker", ".messages-back-to-chats", ".notification-action-button"]) assert.ok(secondary.includes(selector), "Missing secondary variant: " + selector);
  const middle = readFileSync(resolve(root, "src/app/middle-content-button-sculpting.css"), "utf8");
  const middlePrimary = middle.slice(0, middle.indexOf("Secondary actions share"));
  const middleSecondary = middle.slice(middle.indexOf("Secondary actions share"), middle.indexOf("Destructive actions"));
  assert.doesNotMatch(middlePrimary, /\.photo-picker/);
  assert.match(middlePrimary, /a\[class\*="action"\]:not\(\.notification-action-button\)/);
  assert.match(middlePrimary, /a\[class\*="button"\]:not\(\.notification-action-button\)/);
  for (const selector of [".photo-picker", ".messages-back-to-chats", ".notification-action-button"]) assert.ok(middleSecondary.includes(selector));

  const reference = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  const navigation = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
  assert.match(reference, /Purple sidebar button unification[\s\S]*?--tz-button-primary-top/);
  assert.match(reference, /\.tizibane-mobile-link[\s\S]*?var\(--tz-button-mobile-nav-text\)/);
  assert.match(reference, /\.tizibane-mobile-more-trigger[\s\S]*?var\(--tz-button-mobile-more-trigger-text\)/);
  assert.match(navigation, /data-control-appearance="mobile-nav"/);
  const portalMenu = readFileSync(resolve(root, "src/components/portal-disclosure-menu.tsx"), "utf8");
  assert.match(portalMenu, /data-control-appearance="menu-trigger"/);
  assert.match(css, /button:not\\(\\[role="switch"\\]\\):not\\(\\[data-control-appearance\\]\\)/);
});

test("light and dark palettes define separate primary and secondary tokens", () => {
  assert.match(css, /--tz-button-primary-text:\s*#ffffff/i);
  assert.match(css, /--tz-button-secondary-text:\s*#[0-9a-f]{6}/i);
  assert.match(css, /html\[data-theme="dark"\][\s\S]*--tz-button-primary-top/);
  assert.match(css, /html\[data-theme="dark"\][\s\S]*--tz-button-secondary-bg/);
});

test("secondary actions receive tactile default and theme-specific treatments", () => {
  assert.match(css, /\.btn-secondary/);
  assert.match(css, /\.button-secondary/);
  assert.match(css, /button\.text-action/);
  assert.match(css, /Secondary actions keep a soft lavender surface/);
});

test("destructive actions preserve red semantics and their own interaction states", () => {
  assert.match(css, /button\.danger/);
  assert.match(css, /button\.reject/);
  assert.match(css, /button\.delete/);
  assert.match(css, /button\.remove/);
  assert.match(css, /Destructive hover remains red/);
  assert.match(css, /button\.danger[\s\S]*?:active/);
  assert.match(css, /linear-gradient\(145deg, var\(--tz-button-danger-top\), var\(--tz-button-danger-bottom\)\)/);
});

test("selected controls are excluded from ordinary hover and pressed overrides", () => {
  assert.match(css, /Selected\/current states take priority/);
  assert.match(css, /\[aria-pressed="true"\]/);
  assert.match(css, /\[aria-current="page"\]/);
  assert.match(css, /\[aria-selected="true"\]/);
  assert.match(css, /summary\[aria-expanded="true"\]/);
  assert.match(css, /:not\(\[aria-pressed="true"\]\)/);
  assert.match(css, /:not\(\[aria-current="page"\]\)/);
  assert.match(css, /:not\(\[aria-selected="true"\]\)/);
  assert.match(css, /:not\(\[aria-expanded="true"\]\)/);
});

test("disabled and busy controls have the highest state precedence", () => {
  const disabled = css.indexOf("Final state precedence: disabled/busy wins over every visual variant and interaction state.");
  const focus = css.indexOf("Keyboard focus remains unmistakable");
  assert.ok(disabled > focus, "Final disabled override must follow all visual and theme rules");
  assert.match(css, /:is\(:disabled, \[disabled\], \[aria-disabled="true"\], \[aria-busy="true"\]\)/);
  assert.match(css, /box-shadow: none !important/);
  assert.match(css, /transform: none !important/);
  assert.match(css, /nav\[aria-label="Main navigation"\] a:not\(\.reference-top-avatar\)/);
  assert.match(css, /Higher-specificity legacy dark-navigation states must also yield to disabled/);
  assert.match(css, /html:not\(\[data-theme="dark"\]\).*aria-disabled/s);
});

test("tabs, switches, native checkbox/radio and icon-only controls have dedicated rules", () => {
  assert.match(css, /body \.app-layout \[role="tab"\]/);
  assert.match(css, /body \.app-layout \[role="switch"\]/);
  assert.match(css, /body \.app-layout \[role="switch"\]\s*\{\s*background-image: none/);
  assert.match(css, /input:is\(\[type="checkbox"\], \[type="radio"\]\)[\s\S]*drop-shadow/);
  assert.match(css, /\.icon-button/);
  assert.match(css, /\.icon-btn/);
  assert.match(css, /data-icon-button="true"/);
});

test("profile avatar is excluded from CTA styling and keeps its circular image crop", () => {
  assert.match(css, /\.reference-top-actions > a:not\(\.reference-top-avatar\)/);
  assert.match(css, /\.reference-top-actions > a\.reference-top-avatar/);
  assert.match(css, /border-radius: 50%/);
  assert.match(css, /object-fit: cover/);
});

test("site-wide footer markup, generated footer and obsolete artwork are removed", () => {
  for (const page of footerRemovalPages) {
    assert.doesNotMatch(page.content, /<footer\\b|RoyaltyCopyright|community-credit|story-viewer-footer/, page.path);
  }
  assert.doesNotMatch(globalStyles, /main\\s*>\\s*\\.footer|\\.app-layout::after|\\.royalty-copyright|\\.community-credit/);
  assert.doesNotMatch(landingStyles, /\\.footer\\b|footer-social-sharing/);
  assert.doesNotMatch(imageOptimizer, /footer-social-sharing/);
  assert.match(footerRemovalPages.find((page) => page.path.endsWith("/stories/page.tsx")).content, /story-viewer-controls/);
  assert.match(guiCss, /story-viewer-controls nav a/);
});

test("Story creation remains available on the dedicated Stories page", () => {
  const storiesPage = readFileSync(resolve(root, "src/app/home/stories/page.tsx"), "utf8");
  assert.match(storiesPage, /CREATE A STORY/);
  assert.match(storiesPage, /id="story-photo"/);
  assert.match(storiesPage, /className="photo-picker" htmlFor="story-photo"/);
  assert.match(storiesPage, /name="caption"/);
  assert.match(storiesPage, /name="visibility"/);
  assert.match(storiesPage, /Share story/);
});

test("story viewer controls remain app-scoped and photo-safe", () => {
  assert.match(css, /body \.app-layout \.reference-stories-page \.immersive-story-heading button/);
  assert.match(guiCss, /\.reference-stories-page \.story-viewer-controls nav a/);
  assert.match(css, /var\(--tz-button-overlay-bg\)/);
});

test("focus, mobile tap targets and reduced-motion preferences are supported", () => {
  assert.match(css, /:focus-visible/);
  assert.match(css, /@media \(max-width: 600px\)/);
  assert.match(css, /min-height: 44px/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
});

test("page and app-shell backgrounds are not modified", () => {
  parsed.walkRules((rule) => {
    for (const selector of rule.selectors) {
      assert.notEqual(selector, "body .app-layout");
      assert.notEqual(selector, ".app-layout");
    }
  });
  assert.doesNotMatch(css, /\.app-layout\s*\{[^}]*background(?:-color|-image)?\s*:/s);
});


const middleStyleSheet = readFileSync(resolve(root, "src/app/middle-content-button-sculpting.css"), "utf8");
const refinementMarker = "/* TIZIBANE — Simple, Soft & Delightful refinement";
const refinementStart = middleStyleSheet.indexOf(refinementMarker);
const middleCss = refinementStart < 0 ? middleStyleSheet : middleStyleSheet.slice(0, refinementStart);
const middleParsed = postcss.parse(middleCss, { from: "src/app/middle-content-button-sculpting.css#centre-column" });

test("centre-column sculpting loads after the shared button system", () => {
  assert.ok(layout.indexOf("./middle-content-button-sculpting.css") > layout.indexOf("./global-button-system.css"));
  assert.match(middleCss, /\.app-layout\.app-layout > \.app-main\.app-main > \.app-content\.app-content/);
});

test("every centre-column style stays inside the middle content surface", () => {
  middleParsed.walkRules((rule) => {
    for (const selector of rule.selectors) {
      assert.match(selector, /\.app-content/, "Unscoped centre-column selector: " + selector);
    }
  });
  assert.doesNotMatch(middleCss, /\.app-layout\s*\{[^}]*background(?:-color|-image)?\s*:/s);
  assert.doesNotMatch(middleCss, /\.app-main\s*\{[^}]*background(?:-color|-image)?\s*:/s);
});

test("centre-column actions receive shared sculpting in both themes", () => {
  for (const selector of [
    "button:not([role=\"switch\"])", "input:is([type=\"button\"],[type=\"submit\"],[type=\"reset\"])",
    ".photo-picker", ".profile-image-picker", ".content-menu-file",
    "a[class*=\"Action\"]", ".groups-category-chips a", ".social-profile-tabs a",
    "details > summary", "[role=\"menuitem\"]", ".reaction-choice", ".reaction-menu > summary", "[class*=\"submitLink\"]", "file-selector-button"
  ]) assert.ok(middleCss.includes(selector), "Missing middle-column control: " + selector);
  assert.match(middleCss, /var\(--tz-button-shadow\)/);
  assert.match(middleCss, /var\(--tz-button-shadow-hover\)/);
  assert.match(middleCss, /html\[data-theme=\"dark\"\]/);
  assert.match(middleCss, /translateY\(-1px\)/);
  assert.match(middleCss, /translateY\(1px\)/);
});

test("centre-column semantic variants and interaction precedence are preserved", () => {
  assert.match(middleCss, /\.text-action/);
  assert.match(middleCss, /\.btn-secondary/);
  assert.match(middleCss, /\[data-variant=\"danger\"\]/);
  assert.match(middleCss, /\[aria-pressed=\"true\"\]/);
  assert.match(middleCss, /\[aria-busy=\"true\"\]/);
  assert.match(middleCss, /:focus-visible/);
  assert.match(middleCss, /prefers-reduced-motion/);
});

test("story viewer controls retain their photo-safe dark surface with tactile depth", () => {
  assert.match(middleCss, /photo-safe dark face/);
  assert.match(middleCss, /\.reference-stories-page \.immersive-story-heading/);
  assert.match(middleCss, /background-color: var\(--tz-button-overlay-bg\) !important/);
});

test("active Jitsi call surface is excluded from centre-column overrides", () => {
  assert.match(middleCss, /body:not\(\.tizibane-call-active\)/);
  assert.match(middleCss, /active Jitsi call surface/);
});

test("call-screen exclusion selectors are normalized and consistently scoped", () => {
  assert.doesNotMatch(middleCss, /body:not\(\.tizibane-call-active\) body:not\(\.tizibane-call-active\)/);
  middleParsed.walkRules((rule) => {
    for (const selector of rule.selectors) assert.match(selector, /body:not\(\.tizibane-call-active\)/);
  });
});


test("centre-column mobile controls stay within their parent at tablet and phone widths", () => {
  assert.match(middleCss, /@media \(max-width: 820px\)/);
  assert.match(middleCss, /@media \(max-width: 640px\)/);
  assert.match(middleCss, /@media \(max-width: 380px\)/);
  assert.match(middleCss, /max-width: 100% !important/);
  assert.match(middleCss, /overflow-wrap: anywhere !important/);
  assert.match(middleCss, /white-space: normal !important/);
});

test("mobile composer and hero actions stack with full-width touch targets", () => {
  assert.match(middleCss, /\.composer-bottom\s*\{[\s\S]*?flex-direction: column !important/);
  assert.match(middleCss, /\.composer-options\s*\{[\s\S]*?flex-direction: column !important/);
  assert.match(middleCss, /\[class\*="heroActions"\]\s*\{[\s\S]*?grid-template-columns: minmax\(0, 1fr\) !important/);
  assert.match(middleCss, /\.group-card-actions > :is\(a, button, \.btn\)/);
  assert.match(middleCss, /min-height: 44px !important/);
});

test("mobile category and profile tabs scroll horizontally instead of collapsing", () => {
  assert.match(middleCss, /\.groups-category-chips, \.social-profile-tabs/);
  assert.match(middleCss, /flex-wrap: nowrap !important/);
  assert.match(middleCss, /overflow-x: auto !important/);
  assert.match(middleCss, /min-width: max-content !important/);
});

test("mobile feed reactions and comment actions preserve usable alignment", () => {
  assert.match(middleCss, /\.post-interactions\s*\{[\s\S]*?flex-wrap: wrap !important/);
  assert.match(middleCss, /\.comment-form input\s*\{[\s\S]*?flex: 1 1 0 !important/);
  assert.match(middleCss, /\.comment-form \.text-action\s*\{[\s\S]*?width: 44px !important/);
  assert.match(dropdownCss, /max-width:\s*min\(260px, calc\(100vw - 20px\)\)/);
});

test("CSS-module action containers are targeted through their emitted class names", () => {
  for (const classFragment of ["heroActions", "submitControls", "topicActions", "readerFooter", "submitLink", "notificationsLink", "navButton", "notificationsLink", "premiumButton", "readStory", "inquiryForm"]) {
    assert.ok(middleCss.includes('[class*="' + classFragment + '"]'), "Missing hashed CSS-module selector for " + classFragment);
  }
});

test("mobile native file picker and submission actions retain full tap targets", () => {
  assert.match(middleCss, /input\[type="file"\]::file-selector-button\s*\{[\s\S]*?min-height: 44px !important/);
  assert.match(middleCss, /\[class\*="submitControls"\] > :is\(button, a, input\[type="submit"\]\)/);
  assert.match(middleCss, /\[class\*="inquiryForm"\] > button/);
});


test("centre-column legacy sculpting keeps its touch-safe fallback beneath the global sizing contract", () => {
  assert.match(middleCss, /Unified professional sizing contract/);
  assert.match(middleCss, /min-height: 44px !important/);
  assert.match(controlSizingCss, /--tz-control-standard-height:\s*36px/);
  assert.match(controlSizingCss, /--tz-control-compact-height:\s*32px/);
  assert.match(controlSizingCss, /--tz-control-prominent-height:\s*40px/);
  assert.ok(layout.indexOf("./global-control-sizing.css") > layout.indexOf("./middle-content-button-sculpting.css"));
});


test("destructive anchor actions retain red semantics, including CSS-module class names", () => {
  for (const selector of [
    'a.danger', 'a.reject', 'a.delete', 'a.remove',
    'a[class*="danger"]', 'a[class*="delete"]',
    'a[class*="reject"]', 'a[class*="remove"]'
  ]) assert.ok(middleCss.includes(selector), "Missing destructive anchor selector: " + selector);
  assert.match(middleCss, /:not\(\.danger\):not\(\.reject\):not\(\.delete\):not\(\.remove\)/);
  assert.match(middleCss, /:not\(\[data-variant="danger"\]\):not\(\[data-destructive="true"\]\)/);
  assert.ok(middleCss.includes(':is(button, .btn, a, [role="button"])[class*="danger"]'));
  assert.ok(middleCss.includes("background-color: var(--tz-button-danger-bottom) !important"));
  assert.ok(middleCss.includes("background-color: var(--tz-button-danger-hover-bottom) !important"));
});


test("selected-state styling excludes destructive controls on the same element", () => {
  assert.match(middleCss, /:not\(\[class\*="remove"\]\)\n:is\(\[aria-pressed=/);
  assert.doesNotMatch(middleCss, /\n\s+:is\(\[aria-pressed=/);
});


test("sidebar destination visuals belong to the purple-glass layout source, not global sizing", () => {
  const sidebarLayoutCss = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  assert.doesNotMatch(controlSizingCss, /\.tizibane-nav-link/);
  assert.ok(sidebarLayoutCss.includes("Purple sidebar button unification"));
  assert.ok(sidebarLayoutCss.includes("Final desktop sidebar sizing correction"));
  assert.ok(sidebarLayoutCss.includes("linear-gradient(110deg, #9b66a3, #75447f)"));
  assert.match(controlSizingCss, /\.tizibane-profile-destination[\s\S]*min-height: 44px !important/);
  assert.match(controlSizingCss, /\.tizibane-create-post[\s\S]*min-height: 44px !important/);
  assert.ok(css.includes('nav[aria-label="Main navigation"]:not(.tizibane-nav-groups) a'));
});


test("Spotlight submission CTA stays high-contrast in enabled, disabled and focus states", () => {
  assert.match(spotlightCss, /\.reviewForm button\.submitButton/);
  assert.ok(spotlightCss.includes("background-image: linear-gradient(145deg,var(--tz-button-primary-top),var(--tz-button-primary-bottom)) !important"));
  assert.ok(spotlightCss.includes("color: var(--tz-button-primary-text) !important"));
  assert.ok(spotlightCss.includes("-webkit-text-fill-color: var(--tz-button-primary-text) !important"));
  assert.ok(spotlightCss.includes(".reviewForm button.submitButton:disabled"));
  assert.ok(spotlightCss.includes("color: var(--tz-button-disabled-text) !important"));
  assert.match(spotlightCss, /opacity: 1 !important/);
});


test("middle content uses compact standard, primary, tab and nested control sizing", () => {
  assert.match(controlSizingCss, /min-height: 34px !important/);
  assert.match(controlSizingCss, /min-height: 36px !important/);
  assert.match(controlSizingCss, /min-height: 32px !important/);
  assert.match(controlSizingCss, /min-height: 30px !important/);
  assert.match(controlSizingCss, /\[role="tab"\][\s\S]*font-size: 12px !important/);
  assert.match(controlSizingCss, /\[role="menu"\][\s\S]*min-height: 30px !important/);
  assert.match(controlSizingCss, /@media \(pointer: coarse\), \(max-width: 600px\)[\s\S]*min-height: 44px !important/);
  assert.match(controlSizingCss, /--tz-control-standard-height:\s*36px/);
  assert.match(controlSizingCss, /--tz-control-prominent-height:\s*40px/);
});


test("dropdown menus use compact Liquid Glass panels with readable theme-specific text", () => {
  const layoutCss = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  assert.match(layout, /\.\/reference-layout\.css/);
  assert.match(dropdownCss, /TIZIBANE dropdown system — one compact Liquid Glass contract/);
  assert.match(dropdownCss, /\.content-more-panel/);
  assert.match(dropdownCss, /max-width: min\(260px, calc\(100vw - 20px\)\)/);
  assert.match(dropdownCss, /html\[data-theme="dark"\]/);
  assert.ok(dropdownCss.includes("color: var(--tz-button-menu-text) !important"));
  assert.match(dropdownCss, /color: #c9bbd8 !important/);
  assert.match(dropdownCss, /min-height: 30px !important/);
  assert.match(dropdownCss, /@media \(pointer: coarse\), \(max-width: 820px\)/);
  assert.match(dropdownCss, /min-height: 44px !important/);
  assert.match(dropdownCss, /:focus-visible/);
});


test("dropdown refinement loads after theme rules and keeps menus compact, readable and touch-safe", () => {
  assert.ok(layout.indexOf("./dropdown-menu-refinement.css") > layout.indexOf("./light-mode-consistency.css"));
  assert.match(dropdownCss, /\.content-more-panel/);
  assert.match(dropdownCss, /max-width: min\(260px, calc\(100vw - 20px\)\)/);
  assert.match(dropdownCss, /html\[data-theme="dark"\]/);
  assert.ok(dropdownCss.includes("color: var(--tz-button-menu-text) !important"));
  assert.match(dropdownCss, /color: #c9bbd8 !important/);
  assert.match(dropdownCss, /min-height: 30px !important/);
  assert.match(dropdownCss, /@media \(pointer: coarse\), \(max-width: 820px\)/);
  assert.match(dropdownCss, /min-height: 44px !important/);
});


test("middle-content controls use the tighter 30/34/36 hierarchy while phones retain touch targets", () => {
  assert.match(controlSizingCss, /min-height: 34px !important/);
  assert.match(controlSizingCss, /min-height: 36px !important/);
  assert.match(controlSizingCss, /min-height: 32px !important/);
  assert.match(controlSizingCss, /min-height: 30px !important/);
  assert.match(controlSizingCss, /@media \(pointer: coarse\), \(max-width: 600px\)[\s\S]*?min-height: 44px !important/);
});

test("dropdown placement flips above low triggers and escapes clipped card containers", () => {
  const placement = readFileSync(resolve(root, "src/components/dropdown-menu-placement.tsx"), "utf8");
  const dropdown = readFileSync(resolve(root, "src/app/dropdown-menu-refinement.css"), "utf8");
  assert.match(layout, /DropdownMenuPlacement/);
  assert.ok(placement.includes(".content-more-panel"));
  assert.ok(placement.includes(".person-more-menu"));
  assert.ok(placement.includes(".report-menu-popover"));
  const geometry = readFileSync(resolve(root, "src/lib/dropdown-menu-placement-geometry.ts"), "utf8");
  const portal = readFileSync(resolve(root, "src/components/portal-disclosure-menu.tsx"), "utf8");
  assert.ok(placement.includes("calculateViewportMenuPlacement"));
  assert.ok(geometry.includes("availableAbove > availableBelow"));
  assert.ok(geometry.includes("viewport.offsetTop + topInVisualViewport"));
  assert.ok(geometry.includes("viewport.offsetLeft + leftInVisualViewport"));
  assert.ok(portal.includes("createPortal"));
  assert.ok(portal.includes("document.body"));
  assert.ok(portal.includes("aria-controls"));
  assert.ok(portal.includes("data-portal-menu-ancestors"));
  assert.ok(portal.includes("data-portal-menu-app-owned"));
  assert.ok(portal.includes("event.key === \"ArrowDown\""));
  assert.ok(portal.includes("event.stopImmediatePropagation()"));
  assert.ok(portal.includes("summary, a[href]"));
  const report = readFileSync(resolve(root, "src/app/home/report-control.tsx"), "utf8");
  assert.ok(report.includes("createPortal"));
  assert.ok(report.includes("data-portal-menu-ancestors={dialogPortalAncestors}"));
  assert.ok(placement.includes("function resetPlacement"));
  assert.ok(placement.includes("ORIGINAL_MENU_STYLES"));
  assert.ok(placement.includes("menu.style.setProperty(property, original.value, original.priority)"));
  assert.ok(placement.includes("menu.scrollHeight"));
  assert.ok(placement.includes("document.body.querySelectorAll"));
  assert.ok(placement.includes("appRoot.contains(trigger)"));
  assert.ok(placement.includes("observer.observe(document.body"));
  assert.ok(placement.includes('addEventListener("scroll", scheduleForActiveMenus, true)'));
  assert.ok(placement.includes("const activeMenus = new Set<HTMLElement>()"));
  assert.ok(placement.includes("if (activeMenus.size > 0) schedule()"));
  assert.ok(placement.includes('visualViewport?.addEventListener("scroll", scheduleForActiveMenus)'));
  assert.ok(placement.includes('addEventListener("resize", schedule)'));
  assert.match(dropdown, /\.tz-menu-viewport-positioned[\s\S]*?position: fixed !important/);
  assert.match(dropdown, /overflow-y: auto !important/);
  assert.match(dropdown, /body:not\(\.tizibane-call-active\) \.tz-menu-viewport-positioned[\s\S]*?position: fixed !important/);
  assert.match(dropdown, /html\[data-theme="dark"\][\s\S]*?\.tz-menu-viewport-positioned[\s\S]*?background: rgba\(35, 27, 49, \.98\) !important/);
  assert.ok(dropdown.includes("max-height: calc(100dvh - 20px)"));
});

test("dropdown panels and action rows remain compact and readable in both themes", () => {
  const dropdown = readFileSync(resolve(root, "src/app/dropdown-menu-refinement.css"), "utf8");
  assert.match(dropdown, /min-height: 30px !important/);
  assert.ok(dropdown.includes("font: 600 11.5px/1.25 Inter, sans-serif !important"));
  assert.ok(dropdown.includes('html[data-theme="dark"]'));
  assert.ok(dropdown.includes("color: var(--tz-button-menu-text) !important"));
  assert.match(dropdown, /report-menu-trigger[\s\S]*?min-height: 34px !important/);
  assert.ok(dropdown.includes("html[data-theme=\"dark\"]") && dropdown.includes("report-menu-trigger") && dropdown.includes("color: var(--tz-button-menu-text) !important"));
  assert.match(dropdown, /@media \(pointer: coarse\), \(max-width: 820px\)[\s\S]*?report-menu-trigger[\s\S]*?min-height: 44px !important/);
  assert.match(dropdown, /@media \(pointer: coarse\), \(max-width: 820px\)[\s\S]*?min-height: 44px !important/);
  assert.match(dropdown, /content-menu-form > label[\s\S]*?display: grid/);
  assert.ok(dropdown.includes("color: var(--tz-button-menu-danger-text) !important"));
  assert.ok(dropdown.includes("html[data-theme=\"dark\"]") && dropdown.includes("color: var(--tz-button-menu-danger-text) !important"));
});


test("mobile More destination panel keeps its dedicated bottom-bar placement", () => {
  const placement = readFileSync(resolve(root, "src/components/dropdown-menu-placement.tsx"), "utf8");
  const dropdown = readFileSync(resolve(root, "src/app/dropdown-menu-refinement.css"), "utf8");
  assert.doesNotMatch(placement, /tizibane-mobile-more-panel|tizibane-mobile-nav-menu/);
  const referenceLayout = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  assert.match(referenceLayout, /\.tizibane-mobile-more-panel\s*\{[\s\S]*?position: absolute/);
  assert.match(referenceLayout, /bottom: calc\(100% \+ 12px\)/);
  assert.ok(dropdown.includes(".tizibane-mobile-more-panel"));
  assert.match(dropdown, /@media \(max-width: 820px\)[\s\S]*?min-height: 44px !important/);
  assert.match(dropdown, /@media \(pointer: coarse\), \(max-width: 820px\)[\s\S]*?\.tz-menu-viewport-positioned[\s\S]*?min-height: 44px !important/);
});


test("dropdown placement preserves original inline style priorities and excludes active calls", () => {
  const placement = readFileSync(resolve(root, "src/components/dropdown-menu-placement.tsx"), "utf8");
  assert.match(placement, /document\.body\.classList\.contains\("tizibane-call-active"\)/);
  assert.match(placement, /getPropertyPriority\(property\)/);
  assert.match(placement, /setProperty\(property, original\.value, original\.priority\)/);
  assert.match(placement, /"aria-hidden", "data-state", "data-open"/);
  assert.match(placement, /visualViewport\?\.addEventListener\("resize"/);
  assert.match(placement, /visualViewport\?\.height/);
  assert.match(placement, /visualViewport\?\.offsetTop/);
  assert.match(placement, /visualViewport\?\.offsetLeft/);
  assert.match(placement, /setProperty\("position", "fixed", "important"\)/);
  assert.match(placement, /setProperty\("z-index", "12000", "important"\)/);
  assert.match(placement, /"position", "z-index", "box-sizing", "width"/);
});

test("legacy in-card dropdown geometry is removed from the shared menu system", () => {
  const globals = readFileSync(resolve(root, "src/app/globals.css"), "utf8");
  const middle = readFileSync(resolve(root, "src/app/middle-content-button-sculpting.css"), "utf8");
  const layout = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
  const theme = readFileSync(resolve(root, "src/app/theme.css"), "utf8");
  assert.doesNotMatch(globals, /\.app-layout \.content-more-panel\{position:absolute/);
  assert.doesNotMatch(globals, /\.app-layout \.people-directory \.person-more-menu/);
  assert.doesNotMatch(globals, /\.report-menu-popover\{position:absolute/);
  assert.doesNotMatch(middle, /\.content-more-panel\s*\{/);
  assert.doesNotMatch(middle, /\.content-more-menu > summary/);
  assert.doesNotMatch(layout, /person-more-actions\[open\]/);
  assert.doesNotMatch(theme, /report-menu-trigger/);
  assert.match(globals, /story-card \.content-more-menu > \.content-more-trigger/);
  assert.match(layout, /person-more-actions > \.person-more-trigger[\s\S]*?min-height: 34px/);
  assert.match(layout, /pointer: coarse[\s\S]*?person-more-trigger[\s\S]*?min-height: 44px/);
});

test("viewport placement max-height is not locked above the measured available space", () => {
  const dropdown = readFileSync(resolve(root, "src/app/dropdown-menu-refinement.css"), "utf8");
  assert.match(dropdown, /\.tz-menu-viewport-positioned\s*\{[\s\S]*?position: fixed !important/);
  assert.match(dropdown, /max-height: calc\(100dvh - 20px\);/);
  assert.doesNotMatch(dropdown, /max-height: calc\(100dvh - 20px\) !important/);
  assert.match(dropdown, /The mobile More tray keeps its dedicated bottom-bar anchor/);
});
