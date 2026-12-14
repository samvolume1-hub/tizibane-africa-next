import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../src/app/home/settings/page.tsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/app/home/settings/settings-text.module.css", import.meta.url), "utf8");
const theme = readFileSync(new URL("../src/app/theme.css", import.meta.url), "utf8");

test("the pure-black text treatment is scoped to the Settings content wrapper", () => {
  assert.match(page, /import styles from "\.\/settings-text\.module\.css"/);
  assert.match(page, /settings-page \\?\$\{styles\.settingsText\}/);
  assert.match(styles, /\.settingsText,\s*\.settingsText :global\(\*\)/);
});

test("all Settings text, including nested controls and pseudo-elements, is pure black", () => {
  assert.match(styles, /color: #000000 !important/);
  assert.match(styles, /-webkit-text-fill-color: #000000 !important/);
  assert.match(styles, /\.settingsText :global\(\*\)::before/);
  assert.match(styles, /\.settingsText :global\(input\)::placeholder/);
  assert.doesNotMatch(styles, /#fff|#ffffff|white/i);
});

test("the text-only treatment does not change panel surfaces or geometry", () => {
  assert.doesNotMatch(styles, /background\s*:/);
  assert.doesNotMatch(styles, /border\s*:/);
  assert.doesNotMatch(styles, /padding\s*:/);
  assert.doesNotMatch(styles, /width\s*:/);
  assert.doesNotMatch(styles, /height\s*:/);
});

test("shared theme selectors explicitly exclude the Settings page", () => {
  assert.doesNotMatch(theme, /\.app-layout \.app-content(?!:not\(\.settings-page\))/);
  assert.match(theme, /\.app-content:not\(\.settings-page\) \.theme-choice-button/);
  assert.match(theme, /\.app-content:not\(\.settings-page\) :is\(h1,h2,h3,h4\)/);
});
