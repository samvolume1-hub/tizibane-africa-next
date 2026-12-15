import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../src/app/home/settings/page.tsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/app/home/settings/settings-text.module.css", import.meta.url), "utf8");
const theme = readFileSync(new URL("../src/app/theme.css", import.meta.url), "utf8");
const accountDeletionStyles = readFileSync(new URL("../src/components/account-deletion.module.css", import.meta.url), "utf8");

test("the black text treatment is scoped to the Settings content wrapper", () => {
  assert.match(page, /import styles from "\.\/settings-text\.module\.css"/);
  assert.match(page, /settings-page \\?\$\{styles\.settingsText\}/);
});

test("only Dark Mode forces Settings text, nested controls and pseudo-elements to pure black", () => {
  assert.match(styles, /html\[data-theme="dark"\] \.settingsText/);
  assert.match(styles, /html\[data-theme="dark"\] \.settingsText :global\(\*\)/);
  assert.match(styles, /color: #000000 !important/);
  assert.match(styles, /-webkit-text-fill-color: #000000 !important/);
  assert.match(styles, /html\[data-theme="dark"\] \.settingsText :global\(\*\)::before/);
  assert.match(styles, /html\[data-theme="dark"\] \.settingsText :global\(input\)::placeholder/);
  assert.doesNotMatch(styles, /(^|\n)(?!html\[data-theme="dark"\])[^\n]*\.settingsText/);
});

test("Dark Mode keeps the Account Control heading, Delete my account heading and admin protection copy black", () => {
  assert.match(accountDeletionStyles, /:global\(html\[data-theme="dark"\]\) \.zone\.zone > \.eyebrow/);
  assert.match(accountDeletionStyles, /:global\(html\[data-theme="dark"\]\) \.zone\.zone > h2/);
  assert.match(accountDeletionStyles, /:global\(html\[data-theme="dark"\]\) \.zone\.zone > \.protected/);
  assert.match(accountDeletionStyles, /color: #000000 !important/);
  assert.match(accountDeletionStyles, /-webkit-text-fill-color: #000000 !important/);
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
