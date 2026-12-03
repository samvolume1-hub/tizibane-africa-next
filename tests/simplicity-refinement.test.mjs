import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/app/simplicity-refinement.css", import.meta.url), "utf8");
const layout = readFileSync(new URL("../src/app/layout.tsx", import.meta.url), "utf8");
const home = readFileSync(new URL("../src/app/home/page.tsx", import.meta.url), "utf8");
const navigation = readFileSync(new URL("../src/components/navigation-items.ts", import.meta.url), "utf8");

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
