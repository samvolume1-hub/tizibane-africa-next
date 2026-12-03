import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const postcss = require("postcss");

const css = readFileSync(new URL("../src/app/simplicity-refinement.css", import.meta.url), "utf8");
const layout = readFileSync(new URL("../src/app/layout.tsx", import.meta.url), "utf8");
const home = readFileSync(new URL("../src/app/home/page.tsx", import.meta.url), "utf8");
const navigation = readFileSync(new URL("../src/components/navigation-items.ts", import.meta.url), "utf8");
const navigationComponent = readFileSync(new URL("../src/components/community-navigation.tsx", import.meta.url), "utf8");
const homeStories = readFileSync(new URL("../src/app/home/stories/page.tsx", import.meta.url), "utf8");

test("simplicity refinement is imported after the existing app styles", () => {
  assert.ok(layout.includes('import "./simplicity-refinement.css";'));
  assert.ok(layout.indexOf('import "./simplicity-refinement.css";') > layout.indexOf('import "./middle-content-button-sculpting.css";'));
});

test("all palette and component rules are scoped to the authenticated app shell", () => {
  assert.ok(css.includes(".app-layout"));
  assert.doesNotMatch(css, /(^|\n)\s*(?:html|body|:root)\s*\{/);
  assert.doesNotMatch(css, /\.auth-wrap|\.auth-card|\.landing-page/);
});

test("light and dark themes use restrained neutral palettes", () => {
  assert.match(css, /--tz-page:\s*#f3f2f4/i);
  assert.match(css, /--tz-page:\s*#1b1a1f/i);
  assert.match(css, /--tz-accent:\s*#766d80/i);
  assert.match(css, /--tz-accent:\s*#b9afc3/i);
});

test("navigation geometry and responsive structure are not redefined", () => {
  assert.doesNotMatch(css, /(?:grid-template|grid-column|grid-row|position|display|min-height|height|width|padding)\s*:/);
});

test("rounded surfaces and reduced-motion support are present", () => {
  assert.match(css, /border-radius:\s*22px/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});

test("Home and navigation use short, familiar labels", () => {
  assert.ok(home.includes("What's on your mind?"));
  assert.ok(home.includes("Share post"));
  assert.ok(home.includes("FOR YOU"));
  assert.ok(navigation.includes('label: "Profile"'));
  assert.ok(navigation.includes('label: "Activity"'));
  assert.ok(navigation.includes('label: "Promote"'));
  assert.ok(!navigation.includes('label: "My profile"'));
});

test("refinement stylesheet parses as valid CSS", () => {
  const parsed = postcss.parse(css, { from: "src/app/simplicity-refinement.css" });
  assert.ok(parsed.nodes.length > 0);
});

function luminance(hex) {
  const channels = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255);
  const linear = channels.map((value) => value <= 0.04045
    ? value / 12.92
    : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrast(foreground, background) {
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

test("light and dark text and muted labels meet WCAG AA contrast", () => {
  assert.ok(contrast("#302d34", "#f3f2f4") >= 4.5);
  assert.ok(contrast("#6e6972", "#f3f2f4") >= 4.5);
  assert.ok(contrast("#f0eef2", "#1b1a1f") >= 4.5);
  assert.ok(contrast("#c4c0c9", "#1b1a1f") >= 4.5);
});

test("soft primary buttons keep white text readable in both themes", () => {
  for (const surface of ["#7d7287", "#6c6176", "#7c7186", "#6a6074"]) {
    assert.ok(contrast("#ffffff", surface) >= 4.5, "Button contrast fails on " + surface);
  }
});

test("navigation keeps its five-item mobile structure and More tray", () => {
  assert.match(navigationComponent, /<nav className=\{styles\.mobileBar\}/);
  assert.match(navigationComponent, /className=\{styles\.moreTrigger\}/);
  assert.match(navigationComponent, /aria-label="More destinations"/);
  assert.match(navigationComponent, /className=\{styles\.secondaryRail\}/);
  assert.match(css, /\.mobileLink/);
  assert.match(css, /\.moreTrigger/);
});

test("sign-in, sign-out and account safety actions remain clear", () => {
  assert.ok(navigationComponent.includes("Sign out?"));
  assert.ok(navigationComponent.includes("Sign out</button>"));
  assert.ok(homeStories.includes("Stories last 24 hours."));
});
