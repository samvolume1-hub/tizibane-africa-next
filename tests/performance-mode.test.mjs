import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { readPerformanceMode, togglePerformanceMode } from "../src/lib/performance-mode.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const navigation = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
const layout = readFileSync(resolve(root, "src/app/layout.tsx"), "utf8");
const performanceCss = readFileSync(resolve(root, "src/app/performance-mode.css"), "utf8");
const referenceCss = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
const africaWatermarkCss = readFileSync(resolve(root, "src/app/africa-watermark.css"), "utf8");
const manifestIcons = readFileSync(resolve(root, "public/manifest.webmanifest"), "utf8");
const twaManifest = readFileSync(resolve(root, "android/twa-manifest.json"), "utf8");
const icon192 = readFileSync(resolve(root, "public/images/tizibane-app-icon-192.png"));
const icon512 = readFileSync(resolve(root, "public/images/tizibane-app-icon-512.png"));
const icon180 = readFileSync(resolve(root, "public/images/tizibane-app-icon-180.png"));
const mainBackground = readFileSync(resolve(root, "public/images/TIZIBANE mian background.jpg"));
const navigationIcons = readFileSync(resolve(root, "src/components/navigation-icon.tsx"), "utf8");
const performanceModeSource = readFileSync(resolve(root, "src/lib/performance-mode.ts"), "utf8");

test("the toggle handler updates the root DOM mode and selected state", () => {
  const rootElement = { dataset: { theme: "dark", performance: "full" } };
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  let currentMode = readPerformanceMode(storage);
  const button = {
    listeners: new Map(),
    addEventListener(type, callback) { this.listeners.set(type, callback); },
    click() { this.listeners.get("click")?.(); },
  };
  button.addEventListener("click", () => {
    currentMode = togglePerformanceMode(rootElement, storage, currentMode);
  });

  button.click();
  assert.equal(rootElement.dataset.performance, "lite");
  assert.equal(currentMode, "lite");
  assert.equal(storage.getItem("tizibane-performance"), "lite");
  assert.equal(rootElement.dataset.theme, "dark", "performance toggle must not change Light/Dark");

  button.click();
  assert.equal(rootElement.dataset.performance, "full");
  assert.equal(currentMode, "full");
  assert.equal(storage.getItem("tizibane-performance"), "full");
  assert.equal(rootElement.dataset.theme, "dark");
});

test("the selected mode survives a simulated page reload", () => {
  const values = new Map([["tizibane-performance", "lite"]]);
  const storage = { getItem: (key) => values.get(key) ?? null };
  assert.equal(readPerformanceMode(storage), "lite");
  values.set("tizibane-performance", "full");
  assert.equal(readPerformanceMode(storage), "full");
  assert.equal(readPerformanceMode({ getItem: () => null }), "full");
});

test("Full and Lite use distinct icons and expose the selected state accessibly", () => {
  assert.match(navigation, /name=\{performanceMode === "lite" \? "gauge" : "zap"\}/);
  assert.match(navigation, /data-performance-mode=\{performanceMode\}/);
  assert.match(navigation, /aria-pressed=\{performanceMode === "lite"\}/);
  assert.match(navigation, /handlePerformanceModeToggle/);
  assert.match(navigationIcons, /zap:\s*<path/);
  assert.match(navigationIcons, /gauge:\s*<>/);
});

test("Full uses the former Lite flat baseline and Lite removes additional card decoration", () => {
  assert.match(performanceCss, /backdrop-filter:\s*none !important/);
  assert.match(performanceCss, /-webkit-backdrop-filter:\s*none !important/);
  assert.match(performanceCss, /box-shadow:\s*none !important/);
  assert.match(performanceCss, /filter:\s*none !important/);
  assert.match(performanceCss, /\.app-layout \*:not\(\.tizibane-shell-performance-icon\):not\(\.tizibane-shell-theme-icon\)/);
  assert.match(performanceCss, /\.app-layout \*:not\(\.tz-discover-shadow\):not\(\.tizibane-shell-theme\)/);
  assert.match(performanceCss, /\.app-layout \*::before/);
  assert.match(performanceCss, /\.app-layout \*::after/);
  assert.match(performanceCss, /text-shadow:\s*none !important/);
  assert.match(performanceCss, /animation:\s*none !important/);
  assert.match(performanceCss, /transition:\s*none !important/);
  assert.match(performanceCss, /background-image:\s*none !important/);
  assert.match(performanceCss, /--tz-performance-surface:\s*#fffafd/);
  assert.match(performanceCss, /--tz-performance-surface:\s*#192344/);
  assert.ok(performanceCss.includes('html:is([data-performance="full"],[data-performance="lite"])'));
  assert.ok(performanceCss.includes('html[data-performance="lite"]'));
  assert.ok(performanceCss.includes('background: transparent !important'));
  assert.ok(performanceCss.includes('border-color: transparent !important'));
  assert.match(performanceCss, /reference-story-spotlight/);
  assert.match(performanceCss, /messages-workspace/);
  assert.match(performanceCss, /Ultra Lite 2 — remove decorative paint/);
  assert.match(performanceCss, /html\[data-performance="lite"\][\s\S]*?background-image: none !important/);
  assert.match(performanceCss, /\[class\*="card"\]/);
  assert.match(performanceCss, /\[class\*="status"\]/);
  assert.match(performanceCss, /pre,pre code,\.code-block,\[data-code-block\]/);
  assert.match(performanceCss, /overflow-x: auto/);
  assert.match(performanceCss, /Full Mode is untouched/);
});

test("both Light and Dark retain independent Full/Lite selected-state styling", () => {
  assert.match(performanceCss, /data-theme="dark"[^\n]*data-performance="lite"/);
  assert.match(performanceCss, /data-performance-mode="full"/);
  assert.match(performanceCss, /data-performance-mode="lite"/);
  assert.match(performanceCss, /@media\s*\(max-width:\s*820px\)/);
  assert.match(performanceCss, /@media\s*\(max-width:\s*480px\)/);
  assert.match(referenceCss, /\.tizibane-shell-actions\s*\{[\s\S]*?display:\s*flex/);
});

test("the mode is authenticated-app-only and active Jitsi calls are excluded", () => {
  assert.match(performanceCss, /body:not\(\.tizibane-call-active\) \.app-layout/);
  assert.doesNotMatch(performanceCss, /\.tizibane-landing|\.login-page|\.auth-page/);
});

test("the preference is restored before paint, migrates existing users to Full once, and remains separate from Light/Dark", () => {
  assert.ok(layout.includes("dataset.theme = localStorage.getItem"));
  assert.ok(layout.includes("dataset.performance = localStorage.getItem"));
  assert.match(layout, /tizibane-performance/);
  assert.match(layout, /tizibane-performance-version/);
  assert.match(layout, /localStorage\.setItem\([^)]*tizibane-performance[^)]*full/);
  assert.match(navigation, /tizibane-theme/);
  assert.match(performanceModeSource, /tizibane-performance/);
});


test("the large African-pattern background and purple T identity are used throughout the authenticated app", () => {
  assert.ok(navigation.includes("/images/tizibane-app-icon-192.png"));
  assert.doesNotMatch(navigation, /tizibane-africa-community\.webp/);
  assert.ok(africaWatermarkCss.includes("/images/TIZIBANE%20mian%20background.jpg"));
  assert.match(africaWatermarkCss, /\.app-layout::before\s*\{[\s\S]*?background:\s*url\(["']\/images\/TIZIBANE%20mian%20background\.jpg["']\)\s+center center\s*\/\s*cover\s+no-repeat/);
  assert.match(africaWatermarkCss, /\.app-layout::before\s*\{[\s\S]*?pointer-events:\s*none/);
  assert.match(africaWatermarkCss, /\.app-layout::before\s*\{[\s\S]*?opacity:\s*\.05/);
  assert.match(africaWatermarkCss, /html\[data-theme="dark"\]\[data-performance="full"\][\s\S]*?\.app-layout::before\s*\{[^}]*opacity:\s*\.32/);
  assert.ok(africaWatermarkCss.includes('html[data-theme="dark"]'));
  assert.ok(africaWatermarkCss.includes('data-performance="full"'));
  assert.ok(africaWatermarkCss.includes('data-performance="lite"'));
  assert.ok(africaWatermarkCss.includes("body:not(.tizibane-call-active) .app-layout"));
  assert.doesNotMatch(africaWatermarkCss, /background-size:[^;]*(?:54vw|66vw|78vw)/);
  assert.doesNotMatch(africaWatermarkCss, /animation:|@keyframes/);
  assert.ok(layout.includes('import "./africa-watermark.css"'));
  assert.ok(layout.includes("tizibane-app-icon-512.png"));
  assert.ok(layout.includes("tizibane-app-icon-192.png"));
  assert.ok(layout.includes("tizibane-app-icon-180.png"));
  assert.doesNotMatch(layout, /tizibane-africa-(?:icon|community)/);
  assert.ok(manifestIcons.includes("tizibane-app-icon-192.png"));
  assert.ok(manifestIcons.includes("tizibane-app-icon-512.png"));
  assert.ok(manifestIcons.includes('"type": "image/png"'));
  assert.doesNotMatch(manifestIcons, /tizibane-africa-(?:icon|community)/);
  assert.ok(twaManifest.includes("tizibane-app-icon-512.png"));
  assert.doesNotMatch(twaManifest, /tizibane-africa-community/);
  assert.ok(icon192.length > 1000);
  assert.ok(icon512.length > 1000);
  assert.ok(icon180.length > 1000);
  assert.ok(mainBackground.length > 30000);
});

test("the large background remains the final app-shell layer after theme and performance styles", () => {
  const watermarkImport = layout.lastIndexOf('import "./africa-watermark.css"');
  const appearanceImport = layout.lastIndexOf('import "./appearance-control-polish.css"');
  assert.ok(watermarkImport > layout.lastIndexOf('import "./performance-mode.css"'));
  assert.ok(watermarkImport > layout.lastIndexOf('import "./light-mode-consistency.css"'));
  assert.ok(watermarkImport > layout.lastIndexOf('import "./content-button-system.css"'));
  assert.ok(appearanceImport > watermarkImport);
  assert.equal(layout.indexOf('import "./africa-watermark.css"'), watermarkImport);
  assert.match(africaWatermarkCss, /\.app-layout\s*\{[^}]*position:\s*relative/);
  assert.match(africaWatermarkCss, /\.app-layout\s*\{[^}]*isolation:\s*isolate/);
  assert.match(africaWatermarkCss, /\.app-layout::before\s*\{[\s\S]*?background:[^;]*\/\s*cover\s+no-repeat/);
  assert.match(africaWatermarkCss, /\.app-layout::before\s*\{[\s\S]*?z-index:\s*-1/);
  assert.match(africaWatermarkCss, /\.app-layout::before\s*\{[\s\S]*?pointer-events:\s*none/);
  assert.match(africaWatermarkCss, /@media \(max-width: 820px\)/);
  assert.doesNotMatch(performanceCss, /Keep the single static TIZIBANE T artwork watermark/);
});

test("Light and Dark toolbar button source styles own the separated black 3D backing", () => {
  const toolbarActionsCss = readFileSync(resolve(root, "src/app/responsive-navigation-actions.css"), "utf8");
  assert.match(referenceCss, /body \.app-layout \.tizibane-shell-topbar \.tizibane-shell-theme\s*\{[^}]*box-shadow:\s*3px 8px 0 -3px #050507,\s*0 10px 12px rgba\(0,0,0,\.32\),\s*0 1px 0 rgba\(255,255,255,\.86\) inset !important/s);
  assert.match(referenceCss, /html\[data-theme="dark"\] body \.app-layout \.tizibane-shell-topbar \.tizibane-shell-theme\s*\{[^}]*box-shadow:\s*3px 8px 0 -3px #050507,\s*0 10px 12px rgba\(0,0,0,\.38\),\s*0 1px 0 rgba\(255,255,255,\.18\) inset !important/s);
  assert.match(performanceCss, /body \.app-layout \.tizibane-shell-performance\[data-performance-mode="full"\][\s\S]*?box-shadow:\s*3px 8px 0 -3px #050507/);
  assert.match(performanceCss, /html\[data-theme="dark"\] body \.app-layout \.tizibane-shell-performance\[data-performance-mode="full"\][\s\S]*?box-shadow:\s*3px 8px 0 -3px #050507/);
  assert.match(performanceCss, /body \.app-layout \.tizibane-shell-performance\[data-performance-mode="lite"\][\s\S]*?box-shadow:\s*3px 8px 0 -3px #050507/);
  assert.match(performanceCss, /html\[data-theme="dark"\] body \.app-layout \.tizibane-shell-performance\[data-performance-mode="lite"\][\s\S]*?box-shadow:\s*3px 8px 0 -3px #050507/);
  assert.doesNotMatch(performanceCss, /tizibane-shell-performance\[data-performance-mode="lite"\][^}]*box-shadow:\s*none\s*!important/);
  assert.doesNotMatch(toolbarActionsCss, /\.tizibane-shell-performance, \.tizibane-shell-theme\).*box-shadow/s);
  assert.doesNotMatch(toolbarActionsCss, /Separated black 3D backing/);
});
