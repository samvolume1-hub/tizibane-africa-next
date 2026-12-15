import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../src/app/home/settings/page.tsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/app/home/settings/settings-text.module.css", import.meta.url), "utf8");
const theme = readFileSync(new URL("../src/app/theme.css", import.meta.url), "utf8");
const accountDeletionStyles = readFileSync(new URL("../src/components/account-deletion.module.css", import.meta.url), "utf8");
const panel = readFileSync(new URL("../src/components/account-deletion-panel.tsx", import.meta.url), "utf8");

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
  const textRules = styles.split(/\\n(?=\\s*\/\*)/)[0];
  assert.doesNotMatch(textRules, /(^|\\n)(?!html\\[data-theme="dark"\\])[^\\n]*\\.settingsText/);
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

test("Dark Mode gives Account Control a cool glass surface without changing its geometry", () => {
  assert.match(accountDeletionStyles, /:global\(html\[data-theme="dark"\]\) \.zone\s*\{/);
  assert.match(accountDeletionStyles, /background: linear-gradient\(135deg, rgba\(194, 205, 235, \.94\), rgba\(177, 190, 226, \.90\)\) !important/);
  assert.match(accountDeletionStyles, /border-color: rgba\(167, 184, 229, \.72\)/);
  assert.match(accountDeletionStyles, /box-shadow: 0 10px 28px rgba\(8, 16, 42, \.22\)/);
  assert.match(accountDeletionStyles, /:global\(html\[data-theme="dark"\]\) \.zone\.zone > h2/);
  assert.match(accountDeletionStyles, /color: #000000 !important/);
});

test("shared theme selectors explicitly exclude the Settings page", () => {
  assert.doesNotMatch(theme, /\.app-layout \.app-content(?!:not\(\.settings-page\))/);
  assert.match(theme, /\.app-content:not\(\.settings-page\) \.theme-choice-button/);
  assert.match(theme, /\.app-content:not\(\.settings-page\) :is\(h1,h2,h3,h4\)/);
});


test("Settings heading has enough vertical room and cannot crop its eyebrow", () => {
  assert.match(styles, /settingsText :global\(\.settings-welcome\)[\s\S]*?min-height: 112px/);
  assert.match(styles, /settingsText :global\(\.settings-welcome\)[\s\S]*?overflow: visible/);
  assert.match(styles, /settingsText :global\(\.settings-welcome > h1\)[\s\S]*?line-height: 1\.12/);
});

test("Account Control reuses the same card surface as Appearance and Account management", () => {
  assert.match(panel, /theme-settings-card/);
  assert.match(accountDeletionStyles, /\.zone,\s*\.manager\s*\{[\s\S]*?display: grid[\s\S]*?padding: 20px/);
  assert.doesNotMatch(accountDeletionStyles, /\.zone,\s*\.manager\s*\{[^}]*background:/);
});

test("Dark Mode gives every Settings card one matching pale glass surface for pure-black copy", () => {
  assert.match(styles, /html\[data-theme="dark"\] \.settingsText :global\(\.theme-settings-card\)/);
  assert.match(styles, /background: linear-gradient\(135deg, rgba\(194, 205, 235, \.96\), rgba\(177, 190, 226, \.94\)\) !important/);
  assert.match(styles, /border-color: rgba\(167, 184, 229, \.72\)/);
  assert.match(styles, /color: #000000 !important/);
});
