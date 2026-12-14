import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../src/app/home/settings/page.tsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/app/home/settings/settings-text.module.css", import.meta.url), "utf8");

test("Settings page scopes the black-text treatment to its three settings panels", () => {
  assert.match(page, /import styles from "\.\/settings-text\.module\.css"/);
  assert.match(page, /settings-page \\?\$\{styles\.settingsText\}/);
  assert.match(styles, /\.settingsText :global\(\.theme-settings-card\)/);
  assert.match(styles, /\.settingsText :global\(section\[class\*="zone"\]\)/);
});

test("settings panel copy is black without changing panel surfaces or geometry", () => {
  assert.match(styles, /color: #000 !important/);
  assert.match(styles, /-webkit-text-fill-color: #000 !important/);
  assert.doesNotMatch(styles, /background\s*:/);
  assert.doesNotMatch(styles, /border\s*:/);
  assert.doesNotMatch(styles, /padding\s*:/);
});

test("destructive confirmation button retains white text for contrast", () => {
  assert.match(styles, /button\[class\*="dangerButton"\][\s\S]*?color: #fff !important/);
});
