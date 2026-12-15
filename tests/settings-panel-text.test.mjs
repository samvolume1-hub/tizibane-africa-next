import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../src/app/home/settings/page.tsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/app/home/settings/settings-text.module.css", import.meta.url), "utf8");
const theme = readFileSync(new URL("../src/app/theme.css", import.meta.url), "utf8");
const contrastOverrides = readFileSync(new URL("../src/app/text-contrast-overrides.css", import.meta.url), "utf8");
const accountDeletionStyles = readFileSync(new URL("../src/components/account-deletion.module.css", import.meta.url), "utf8");
const panel = readFileSync(new URL("../src/components/account-deletion-panel.tsx", import.meta.url), "utf8");

test("the black text treatment is scoped to the Settings content wrapper", () => {
  assert.match(page, /import styles from "\.\/settings-text\.module\.css"/);
  assert.match(page, /app-content settings-page \$\{styles\.settingsText\}/);
});

test("only Dark Mode forces Settings text, nested controls and pseudo-elements to pure black", () => {
  assert.match(styles, /html\[data-theme="dark"\] \.settingsText[\s\S]*?color: #000000 !important/);
  assert.match(styles, /html\[data-theme="dark"\] \.settingsText :global\(\*\)::before/);
  assert.match(styles, /html\[data-theme="dark"\] \.settingsText :global\(input\)::placeholder/);
  assert.doesNotMatch(styles, /(^|\n)\.settingsText[^\n]*\{[^}]*color:\s*#000000/);
});

test("Dark Mode keeps the Account Control heading, Delete my account heading and admin protection copy black", () => {
  assert.match(accountDeletionStyles, /:global\(html\[data-theme="dark"\]\) \.zone\.zone > \.eyebrow/);
  assert.match(accountDeletionStyles, /:global\(html\[data-theme="dark"\]\) \.zone\.zone > h2/);
  assert.match(accountDeletionStyles, /:global\(html\[data-theme="dark"\]\) \.zone\.zone > \.protected/);
  assert.match(accountDeletionStyles, /color: #000000 !important/);
  assert.match(accountDeletionStyles, /-webkit-text-fill-color: #000000 !important/);
});

test("Settings heading spacing is isolated to the heading container", () => {
  const heading = styles.match(/\.settingsText :global\(\.settings-welcome\) \{([^}]*)\}/)?.[1] ?? "";
  assert.match(heading, /min-height: 112px/);
  assert.match(heading, /padding: 22px 28px 20px/);
  assert.match(heading, /overflow: visible/);
  assert.doesNotMatch(heading, /background\s*:/);
});

test("Account Control reuses the shared Settings card surface", () => {
  assert.match(panel, /className=\{"theme-settings-card " \+ styles\.zone\}/);
  assert.match(accountDeletionStyles, /\.zone,\s*\.manager\s*\{[\s\S]*?display: grid[\s\S]*?padding: 20px/);
  assert.doesNotMatch(accountDeletionStyles, /:global\(html\[data-theme="dark"\]\) \.zone\s*\{/);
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

test("Account Control shares the same Dark Mode glass surface as other Settings cards", () => {
  assert.match(styles, /html\[data-theme="dark"\] \.settingsText :global\(\.theme-settings-card\)/);
  assert.match(styles, /background: linear-gradient\(135deg, rgba\(194, 205, 235, \.96\), rgba\(177, 190, 226, \.94\)\) !important/);
  assert.match(styles, /border-color: rgba\(167, 184, 229, \.72\)/);
  assert.match(styles, /color: #000000 !important/);
});

test("global Dark Mode white-text override excludes Settings while remaining active on other app pages", () => {
  const globalWhiteTextRule = contrastOverrides.slice(contrastOverrides.indexOf("DARK MODE — primary content copy"));
  assert.ok(globalWhiteTextRule.includes('html[data-theme="dark"] body .app-layout .app-content:not(.settings-page) :is('));
  assert.ok(globalWhiteTextRule.includes("color: #ffffff !important"));
  assert.ok(globalWhiteTextRule.includes("-webkit-text-fill-color: #ffffff !important"));
});


const appearancePolish = readFileSync(new URL("../src/app/appearance-control-polish.css", import.meta.url), "utf8");
const rootLayout = readFileSync(new URL("../src/app/layout.tsx", import.meta.url), "utf8");
const themeSettings = readFileSync(new URL("../src/components/theme-settings.tsx", import.meta.url), "utf8");

test("premium Appearance styling is loaded last and scoped to the authenticated Appearance card", () => {
  assert.match(rootLayout, /import "\.\/africa-watermark\.css";\\s*import "\.\/appearance-control-polish\.css";/);
  assert.match(appearancePolish, /body \.app-layout \.app-content\.settings-page > \.theme-settings-card\[aria-labelledby="theme-settings-title"\]/);
  assert.doesNotMatch(appearancePolish, /body\s*\{[\s\S]*?background:/);
  assert.doesNotMatch(appearancePolish, /\.welcome|\.settings-welcome|\.app-layout\.app-content:not\(\.settings-page\)/);
});

test("Light and Dark selection cards keep their accessible, persistent theme behaviour", () => {
  assert.match(themeSettings, /aria-pressed=\{theme === "light"\}/);
  assert.match(themeSettings, /aria-pressed=\{theme === "dark"\}/);
  assert.match(themeSettings, /chooseTheme\("light"\)/);
  assert.match(themeSettings, /chooseTheme\("dark"\)/);
  assert.match(themeSettings, /localStorage\.setItem\(STORAGE_KEY, nextTheme\)/);
  assert.match(appearancePolish, /:focus-visible/);
  assert.match(appearancePolish, /prefers-reduced-motion: reduce/);
  assert.match(appearancePolish, /theme-choice-preview-dark[\s\S]*?background: linear-gradient\(145deg, #30243f 0%, #211a32 58%, #171a31 100%\)/);
});

test("Dark Mode Appearance card retains the established cool-glass panel and dark readable ink", () => {
  assert.match(appearancePolish, /html\[data-theme="dark"\] body \.app-layout \.app-content\.settings-page > \.theme-settings-card/);
  assert.match(appearancePolish, /rgba\(218,225,245,\.98\), rgba\(194,205,235,\.96\)/);
  assert.match(appearancePolish, /color: #171321 !important/);
});
