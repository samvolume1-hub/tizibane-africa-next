import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const postcss = require("postcss");
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const styleSheet = readFileSync(resolve(root, "src/app/middle-content-button-sculpting.css"), "utf8");
const refinementMarker = "/* TIZIBANE — Simple, Soft & Delightful refinement";
const refinementStart = styleSheet.indexOf(refinementMarker);
assert.notEqual(refinementStart, -1, "Refinement section must remain in the existing final stylesheet");
const css = styleSheet.slice(refinementStart);
const layout = readFileSync(resolve(root, "src/app/layout.tsx"), "utf8");

function luminance(hex) {
  const channels = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const linear = channels.map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}
function contrast(a, b) {
  const x = luminance(a.replace("#", ""));
  const y = luminance(b.replace("#", ""));
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

test("refinement stylesheet parses and loads after the existing style stack", () => {
  const parsed = postcss.parse(css, { from: "src/app/middle-content-button-sculpting.css#refinement" });
  assert.ok(parsed.nodes.length > 0);
  assert.ok(layout.includes('import "./middle-content-button-sculpting.css";'));
  assert.doesNotMatch(layout, /simple-soft-delightful\.css/);
});

test("every refinement selector is scoped to authenticated app content", () => {
  const parsed = postcss.parse(css);
  parsed.walkRules((rule) => {
    for (const selector of rule.selectors) {
      assert.ok(selector.includes(".app-layout"), "Unscoped selector: " + selector);
    }
  });
  assert.doesNotMatch(css, /\.tizibane-landing|\.login-page|\.auth-page/);
});

test("light and dark text and primary controls meet WCAG AA contrast", () => {
  assert.ok(contrast("#302c35", "#f2f1f4") >= 4.5);
  assert.ok(contrast("#6c6671", "#ffffff") >= 4.5);
  assert.ok(contrast("#ffffff", "#756782") >= 4.5);
  assert.ok(contrast("#302c35", "#deddd8") >= 4.5);
  assert.ok(contrast("#625b66", "#deddd8") >= 4.5);
  assert.ok(contrast("#93869c", "#f7f6f0") >= 3);
  assert.ok(contrast("#8a7d95", "#deddd8") >= 3);
  assert.ok(contrast("#8a7d95", "#dbd4e9") >= 3);
  assert.ok(contrast("#c5bfd2", "#d9cacf") >= 3);
});


test("actual light and dark theme tokens meet WCAG contrast thresholds", () => {
  const lightBlock = css.match(/body:not\(\.tizibane-call-active\) \.app-layout \{([\s\S]*?)\n\}/)?.[1];
  const darkBlock = css.match(/html\[data-theme="dark"\] body:not\(\.tizibane-call-active\) \.app-layout \{([\s\S]*?)\n\}/)?.[1];
  assert.ok(lightBlock, "Light theme token block must exist");
  assert.ok(darkBlock, "Dark theme token block must exist");

  const token = (block, name) => {
    const value = block.match(new RegExp("--tz-" + name + ":\\s*(#[0-9a-f]{6})", "i"))?.[1];
    assert.ok(value, "Missing theme token: " + name);
    return value;
  };

  for (const [name, block, fieldBackground] of [
    ["light", lightBlock, token(lightBlock, "surface")],
    ["dark", darkBlock, "#deddd8"],
  ]) {
    const text = token(block, "text");
    const muted = token(block, "muted");
    const primaryText = token(block, "button-primary-text");
    const primaryFace = token(block, "button-primary-bottom");
    const secondaryText = token(block, "button-secondary-text");
    const secondaryFace = token(block, "button-secondary-bg");
    const fieldBorder = token(block, "field-border");

    assert.ok(contrast(text, token(block, "surface")) >= 4.5, name + " body text");
    assert.ok(contrast(muted, token(block, "surface")) >= 4.5, name + " muted text");
    assert.ok(contrast(primaryText, primaryFace) >= 4.5, name + " primary button");
    assert.ok(contrast(secondaryText, secondaryFace) >= 4.5, name + " secondary button");
    assert.ok(contrast(fieldBorder, fieldBackground) >= 3, name + " field boundary");
  }
  assert.ok(contrast("#6c6671", "#f7f6f0") >= 4.5, "light inactive navigation text");
  assert.ok(contrast("#443c4b", "#dbd4e9") >= 4.5, "light active navigation text");
  assert.ok(contrast("#625b66", "#deddd8") >= 4.5, "dark inactive navigation text");
  assert.ok(contrast("#443c4b", "#c5bfd2") >= 4.5, "dark active navigation text");
});

test("navigation refinements change colours only, not layout or destinations", () => {
  const parsed = postcss.parse(css);
  const allowed = new Set(["border-color", "background-color", "background-image", "background", "color", "-webkit-text-fill-color"]);
  parsed.walkRules((rule) => {
    if (!rule.selector.includes('nav[aria-label="Main navigation"]') &&
        !rule.selector.includes('nav[aria-label="Mobile navigation"]') &&
        !rule.selector.includes('nav[aria-label="More community destinations"]')) return;
    rule.walkDecls((decl) => assert.ok(allowed.has(decl.prop), "Navigation geometry changed: " + decl.prop));
  });
  assert.doesNotMatch(css, /nav\[aria-label="(?:Main navigation|Mobile navigation|More community destinations)"\][^{]*\{[^}]*grid-template|nav\[aria-label="(?:Main navigation|Mobile navigation|More community destinations)"\][^{]*\{[^}]*min-height/s);
});

test("cards, controls and fields use the softer rounded design", () => {
  assert.match(css, /border-radius: 20px !important/);
  assert.match(css, /--tz-button-radius: 16px/);
  assert.match(css, /border-radius: 14px !important/);
  assert.doesNotMatch(css, /--tz-page\s*:/);
  assert.doesNotMatch(css, /background:\s*var\(--tz-page\)/);
  assert.doesNotMatch(css, /\.app-layout\s*>\s*\.app-main/);
  assert.match(css, /--tz-accent: #756782/);
  assert.match(css, /--tz-accent: #756782/);
  assert.match(css, /--tz-field-border: #93869c/);
  assert.match(css, /--tz-field-border: #857987/);
  assert.match(css, /--tz-accent-soft: #f1e0e6/);
  assert.match(css, /--tz-surface: #f7f6f0/);
  assert.match(css, /--tz-border: #dbd4e9/);
  assert.match(css, /--tz-button-secondary-bg: #f1e0e6/);
  assert.match(css, /background: #dbd4e9 !important/);
  assert.match(css, /--tz-surface: #deddd7/);
  assert.match(css, /--tz-surface-raised: #e6e5df/);
  assert.match(css, /--tz-text: #302c35/);
  assert.match(css, /--tz-muted: #6c6671/);
  assert.match(css, /--tz-button-secondary-bg: #d9cacf/);
  assert.match(css, /color-scheme: light/);
});

test("text-field styling excludes native choice and action inputs", () => {
  const parsed = postcss.parse(css);
  let checked = 0;
  parsed.walkRules((rule) => {
    if (!rule.selector.includes("input:not") && !rule.selector.includes(":is(input")) return;
    let stylesTextFields = false;
    rule.walkDecls((decl) => {
      if (["border-radius", "background", "background-color", "outline"].includes(decl.prop)) {
        stylesTextFields = true;
      }
    });
    if (!stylesTextFields) return;
    checked += 1;
    assert.match(rule.selector, /not\(\[type="checkbox"\]\)/);
    assert.match(rule.selector, /not\(\[type="radio"\]\)/);
    assert.match(rule.selector, /not\(\[type="range"\]\)/);
    assert.match(rule.selector, /not\(\[type="hidden"\]\)/);
  });
  assert.ok(checked >= 2, "Light and dark text-field rules must be covered");
});

test("protected app-wide page backgrounds are not overridden by this refinement", () => {
  assert.doesNotMatch(css, /--tz-page\s*:/);
  assert.doesNotMatch(css, /background(?:-color)?\s*:\s*var\(--tz-page\)/);
  assert.doesNotMatch(css, /\.app-layout\s*>\s*\.app-main/);
});

test("call screen styles are excluded and reduced motion is respected", () => {
  assert.match(css, /body:not\(\.tizibane-call-active\)/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
});

test("the simplified copy keeps essential privacy and upload limits clear", () => {
  const home = readFileSync(resolve(root, "src/app/home/page.tsx"), "utf8");
  const profile = readFileSync(resolve(root, "src/app/home/profile/page.tsx"), "utf8");
  const people = readFileSync(resolve(root, "src/app/home/people/page.tsx"), "utf8");
  const group = readFileSync(resolve(root, "src/app/home/groups/[id]/page.tsx"), "utf8");
  const blocked = readFileSync(resolve(root, "src/app/home/blocked/page.tsx"), "utf8");
  assert.match(home, /Stories will appear here\./);
  assert.match(home, /Add a caption or share text only\./);
  assert.match(profile, /Your country stays private/);
  assert.match(people, /Blocked and muted members are excluded/);
  assert.match(group, /2 MB max/);
  assert.match(group, /aim for 1 MB/);
  assert.match(blocked, /Blocked people can't see your profile/);
});

test("inline notification panels use the calm theme without changing their behavior", () => {
  assert.match(css, /aria-labelledby="push-onboarding-title"/);
  assert.match(css, /aria-labelledby="push-notifications-title"/);
  assert.match(css, /aria-labelledby="notification-sound-title"/);
  assert.match(css, /body:has\(\.app-layout\)/);
});

test("existing image sizing and avatar geometry are left alone", () => {
  assert.doesNotMatch(css, /object-fit|aspect-ratio|profile-avatar-image|profile-avatar-fallback/);
  assert.match(css, /\.app-content \.post-photo \{/);
});

test("public Welcome and Login remain outside the refinement scope", () => {
  const welcome = readFileSync(resolve(root, "src/app/page.tsx"), "utf8");
  const login = readFileSync(resolve(root, "src/app/login/page.tsx"), "utf8");
  assert.doesNotMatch(welcome, /app-layout/);
  assert.doesNotMatch(login, /app-layout/);
  assert.doesNotMatch(css, /\.auth-wrap|\.auth-card|\.login-page|\.landing-page/);
});


test("specialist admin and advertising copy stays short and payment-safe", () => {
  const announcements = readFileSync(resolve(root, "src/app/home/announcements/manage/page.tsx"), "utf8");
  const premiumAdmin = readFileSync(resolve(root, "src/app/home/premium/admin/page.tsx"), "utf8");
  const premium = readFileSync(resolve(root, "src/app/home/premium/page.tsx"), "utf8");
  assert.match(announcements, /Publish now sends an in-app alert, email and browser alert where available/);
  assert.match(announcements, /Drafts are not sent/);
  assert.match(premiumAdmin, /Saved as unpaid drafts\. Confirm payment before publishing/);
  assert.match(premiumAdmin, /2 MB max each/);
  assert.match(premium, /No registered company needed/);
  assert.match(premium, /sales and enquiries aren't guaranteed/);
});

test("specialist admin and advertising cards use the shared soft surfaces", () => {
  assert.match(css, /\.premium-audience-card/);
  assert.match(css, /\.premium-process/);
  assert.match(css, /\.premium-bottom-cta/);
  assert.match(css, /\.feature-admin-form-card/);
  assert.match(css, /\.feature-admin-list/);
});


test("upload guidance keeps the preferred target and hard size limit clear", () => {
  const home = readFileSync(resolve(root, "src/app/home/page.tsx"), "utf8");
  const stories = readFileSync(resolve(root, "src/app/home/stories/page.tsx"), "utf8");
  const premiumAdmin = readFileSync(resolve(root, "src/app/home/premium/admin/page.tsx"), "utf8");
  assert.match(home, /Aim for 1 MB per photo · 2 MB max/);
  assert.match(stories, /aim for 1 MB · 2 MB max/);
  assert.match(premiumAdmin, /aim for 1 MB · 2 MB max each/);
});

test("notification empty state uses clear, non-repetitive wording", () => {
  const notifications = readFileSync(resolve(root, "src/app/home/notifications/page.tsx"), "utf8");
  assert.match(notifications, /unread alerts/);
  assert.match(notifications, /New activity will appear here/);
});
