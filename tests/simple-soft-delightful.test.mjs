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

test("dark text meets WCAG AA and control borders stay visible", () => {
  assert.ok(contrast("#302c35", "#f7f6f0") >= 4.5);
  assert.ok(contrast("#6c6671", "#f7f6f0") >= 4.5);
  assert.ok(contrast("#29252d", "#d2d1cc") >= 4.5);
  assert.ok(contrast("#5c5760", "#d2d1cc") >= 4.5);
  assert.ok(contrast("#93869c", "#f7f6f0") >= 3);
  assert.ok(contrast("#7c7184", "#d2d1cc") >= 3);
  assert.ok(contrast("#63586f", "#cdbec4") >= 3);
});

test("dark mode is the same light palette, exactly 15 percent darker", () => {
  assert.match(css, /theme-choice-preview-dark \{[\s\S]*?background: #d5d5d6 !important/);
  assert.doesNotMatch(css, /theme-choice-preview-dark \{[\s\S]*?background: #19191f/);
  const lightBlock = css.match(/^body:not\(\.tizibane-call-active\) \.app-layout \{([\s\S]*?)\n\}/m)?.[1];
  const darkBlock = css.match(/html\[data-theme="dark"\] body:not\(\.tizibane-call-active\) \.app-layout \{([\s\S]*?)\n\}/)?.[1];
  assert.ok(lightBlock, "Light theme token block must exist");
  assert.ok(darkBlock, "Dark theme token block must exist");
  const token = (block, name) => block.match(new RegExp("--tz-" + name + ":\\s*(#[0-9a-f]{6})", "i"))?.[1].toLowerCase();
  const expected =   {
      "accent": [
          "#756782",
          "#63586f"
      ],
      "accent-strong": [
          "#665a72",
          "#574d61"
      ],
      "accent-soft": [
          "#f1e0e6",
          "#cdbec4"
      ],
      "surface": [
          "#f7f6f0",
          "#d2d1cc"
      ],
      "surface-raised": [
          "#fffefa",
          "#d9d8d5"
      ],
      "border": [
          "#dbd4e9",
          "#bab4c6"
      ],
      "field-border": [
          "#93869c",
          "#7c7184"
      ],
      "text": [
          "#302c35",
          "#29252d"
      ],
      "muted": [
          "#6c6671",
          "#5c5760"
      ],
      "focus": [
          "#766b83",
          "#645b6f"
      ],
      "button-focus": [
          "#766b83",
          "#645b6f"
      ],
      "button-primary-top": [
          "#c5bfd2",
          "#a7a2b3"
      ],
      "button-primary-bottom": [
          "#b8acc7",
          "#9c92a9"
      ],
      "button-primary-border": [
          "#665a72",
          "#574d61"
      ],
      "button-primary-text": [
          "#302c35",
          "#29252d"
      ],
      "button-secondary-top": [
          "#ffffff",
          "#d9d9d9"
      ],
      "button-secondary-bg": [
          "#f1e0e6",
          "#cdbec4"
      ],
      "button-secondary-text": [
          "#443c4b",
          "#3a3340"
      ],
      "button-secondary-border": [
          "#756782",
          "#63586f"
      ]
  };
  const darken = (hex) => "#" + [1,3,5].map(i => Math.round(parseInt(hex.slice(i,i+2),16)*0.85).toString(16).padStart(2,"0")).join("");
  for (const [name, [light, dark]] of Object.entries(expected)) {
    assert.equal(token(lightBlock,name), light, "Light " + name + " changed");
    assert.equal(token(darkBlock,name), dark, "Dark " + name + " must be 15% darker");
    if (name === "field-border") {
      assert.equal(dark, "#7c7184", "Field border keeps the 3:1 control contrast floor");
    } else {
      assert.equal(dark, darken(light), name + " must be derived from the light colour");
    }
  }
  const parsed = postcss.parse(css);
  parsed.walkRules((rule) => {
    if (!rule.selector.includes('html[data-theme="dark"]') || !rule.selector.includes(".app-content")) return;
    assert.match(rule.selector, /theme-choice-preview-dark|theme-choice-check|nav-illustration|member-profile-hero|member-profile-cover-fallback|member-profile-avatar|member-profile-identity|member-profile-bio|member-profile-comment|community-stories-page \.story-card|groups-page|premium-content|message-own|message-theirs|message-bubble/,
      "Dark mode may only darken the existing fixed-colour profile/story surfaces: " + rule.selector);
  });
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
  assert.match(css, /--tz-field-border: #7c7184/);
  assert.match(css, /--tz-accent-soft: #f1e0e6/);
  assert.match(css, /--tz-surface: #f7f6f0/);
  assert.match(css, /--tz-border: #dbd4e9/);
  assert.match(css, /--tz-button-secondary-bg: #f1e0e6/);
  assert.match(css, /background: #dbd4e9 !important/);
  assert.match(css, /--tz-surface: #d2d1cc/);
  assert.match(css, /--tz-surface-raised: #d9d8d5/);
  assert.match(css, /--tz-text: #29252d/);
  assert.match(css, /--tz-muted: #5c5760/);
  assert.match(css, /--tz-button-secondary-bg: #cdbec4/);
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
  assert.ok(checked >= 1, "Shared text-field rule must be covered");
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
  assert.doesNotMatch(css, /object-fit|aspect-ratio/);
  assert.doesNotMatch(css, /(?:^|[,\\s])\\.profile-avatar-(?:image|fallback)\\s*\\{[^}]*\\b(?:width|height|border-radius|object-fit)\\s*:/s);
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


test("legacy member profile and story fixed colours are darkened by exactly 15%", () => {
  const darkProfile = styleSheet.slice(styleSheet.lastIndexOf("/* Authenticated text/surface parity audit"));
  assert.match(darkProfile, /member-profile-hero[\s\S]*?background: linear-gradient\(145deg,#1c1326,#301e39 58%,#14101e\)/);
  assert.match(darkProfile, /member-profile-identity h1[\s\S]*?color: #d9d9d9/);
  assert.match(darkProfile, /member-profile-identity span[\s\S]*?color: #b1a7b7/);
  assert.match(darkProfile, /member-profile-bio p[\s\S]*?color: #c2bbc6/);
  assert.match(darkProfile, /community-stories-page \.story-card[\s\S]*?background: linear-gradient\(145deg,#111814,#0b0f0d\)/);
  assert.match(darkProfile, /story-caption,.story-author small,.story-expiry/);
  assert.ok(contrast("#b1a7b7", "#14101e") >= 4.5);
  assert.ok(contrast("#c2bbc6", "#18111f") >= 4.5);
  assert.ok(contrast("#bfc6c0", "#0b0f0d") >= 4.5);
});

test("notification and announcement copy use shared theme text tokens in both modes", () => {
  const audit = styleSheet.slice(styleSheet.lastIndexOf("/* Authenticated text/surface parity audit"));
  assert.match(audit, /notification-copy p[\s\S]*?color: var\(--tz-text\)/);
  assert.match(audit, /notification-copy > span[\s\S]*?color: var\(--tz-muted\)/);
  assert.match(audit, /feature-announcement-card,.feature-admin-form-card,.feature-admin-list,.feature-admin-item/);
  assert.match(audit, /:not\(\.home-pinned-label\)/);
  assert.ok(contrast("#302c35", "#f7f6f0") >= 4.5);
  assert.ok(contrast("#6c6671", "#f7f6f0") >= 4.5);
  assert.ok(contrast("#29252d", "#d2d1cc") >= 4.5);
  assert.ok(contrast("#5c5760", "#d2d1cc") >= 4.5);
});


test("shared authenticated surfaces enforce readable text, muted copy, disabled and focus states", () => {
  const audit = styleSheet.slice(styleSheet.lastIndexOf("/* Shared text hierarchy for the existing soft surfaces."));
  assert.match(audit, /\.profile-editor,.post-card,.person-card,.notification-card/);
  assert.match(audit, /color: var\(--tz-text\) !important/);
  assert.match(audit, /color: var\(--tz-muted\) !important/);
  assert.match(audit, /:disabled,\[aria-disabled="true"\]/);
  assert.match(audit, /:focus-visible/);
  assert.match(audit, /\.home-pinned-label/);
  assert.match(audit, /\.feature-status|\[class\*="status"\]/);
  assert.ok(contrast("#29252d", "#d9d8d5") >= 4.5);
  assert.ok(contrast("#5c5760", "#d9d8d5") >= 4.5);
});


test("Groups CSS-module surfaces no longer switch to a separate plum Dark Mode", () => {
  const audit = styleSheet.slice(styleSheet.lastIndexOf("/* GROUPS — the older CSS modules"));
  assert.match(audit, /groups-page[\s\S]*?background: #d5d4d2 !important/);
  assert.match(audit, /create-group-section \[class\*="shell"\][\s\S]*?background: linear-gradient\(145deg,#d5d4d2 0%,#cfccc8 100%\)/);
  assert.match(audit, /\[class\*="choiceSelected"\][\s\S]*?background: #d4c9ce/);
  assert.match(audit, /color: #56515b !important/);
  assert.ok(contrast("#56515b", "#cfccc8") >= 4.5);
  assert.ok(contrast("#29252d", "#d9d7d5") >= 4.5);
});


test("Premium advertising no longer introduces an independent plum Dark Mode", () => {
  const audit = styleSheet.slice(styleSheet.lastIndexOf("/* PREMIUM ADVERTISING — remove the legacy"));
  assert.match(audit, /premium-audience-card,.premium-package,.premium-process,.premium-bottom-cta/);
  assert.match(audit, /background: linear-gradient\(145deg,var\(--tz-surface-raised\),var\(--tz-surface\)\)/);
  assert.match(audit, /\.premium-steps,.premium-intro,.premium-pricing-note[\s\S]*?background: transparent/);
  assert.match(audit, /color: var\(--tz-text\) !important/);
  assert.match(audit, /color: var\(--tz-muted\) !important/);
  assert.ok(contrast("#29252d", "#d9d8d5") >= 4.5);
  assert.ok(contrast("#5c5760", "#d9d8d5") >= 4.5);
});


test("message workspace text and bubble colours stay consistent with the shared theme", () => {
  const audit = styleSheet.slice(styleSheet.lastIndexOf("/* MESSAGES — sidebar"));
  assert.match(audit, /messages-titlebar,.messages-sidebar,.messages-selected-heading/);
  assert.match(audit, /message-own[\s\S]*?background: linear-gradient\(145deg,#213127,#132018\)/);
  assert.match(audit, /message-theirs[\s\S]*?background: #0f1612/);
  assert.match(audit, /message-bubble :is\(p,span,strong\)[\s\S]*?color: #d9d9d9/);
  assert.ok(contrast("#d9d9d9", "#0f1612") >= 4.5);
});


test("Groups category filters and search controls retain selected and readable states", () => {
  const audit = styleSheet.slice(styleSheet.lastIndexOf("/* Groups filters and search controls"));
  assert.match(audit, /groups-category-chips\] a\[aria-current="page"\][\s\S]*?background: #76145c/);
  assert.match(audit, /groups-search-row[\s\S]*?background: #d0ccc8/);
  assert.match(audit, /color: #d9d9d9 !important/);
  assert.ok(contrast("#d9d9d9", "#76145c") >= 4.5);
  assert.ok(contrast("#29252d", "#d0ccc8") >= 4.5);
});
