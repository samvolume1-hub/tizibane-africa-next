import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const navigation = readFileSync(resolve(root, "src/components/community-navigation.tsx"), "utf8");
const layout = readFileSync(resolve(root, "src/app/layout.tsx"), "utf8");
const performanceCss = readFileSync(resolve(root, "src/app/performance-mode.css"), "utf8");
const referenceCss = readFileSync(resolve(root, "src/app/reference-layout.css"), "utf8");
const navigationIcons = readFileSync(resolve(root, "src/components/navigation-icon.tsx"), "utf8");

test("Full/Lite is an independent preference and does not replace Light/Dark", () => {
  assert.match(navigation, /useState<"full" \| "lite">\("full"\)/);
  assert.match(navigation, /tizibane-shell-performance-control/);
  assert.match(navigation, /tizibane-shell-theme-control/);
  assert.match(navigation, /togglePerformanceMode/);
  assert.match(navigation, /tizibane-performance/);
  assert.match(navigation, /toggleTheme/);
  assert.match(navigation, /tizibane-theme/);
});

test("performance preference is restored before the authenticated app paints", () => {
  assert.ok(layout.includes("dataset.performance = localStorage.getItem"));
  assert.match(layout, /tizibane-performance/);
});

test("Lite removes backdrop compositing and simplifies major surface shadows", () => {
  assert.match(performanceCss, /html\[data-performance="lite"\]/);
  assert.match(performanceCss, /backdrop-filter:\s*none !important/);
  assert.match(performanceCss, /-webkit-backdrop-filter:\s*none !important/);
  assert.match(performanceCss, /box-shadow:\s*0 3px 10px/);
});

test("Lite styling is scoped to the authenticated app and leaves active Jitsi calls untouched", () => {
  assert.match(performanceCss, /body:not\(\.tizibane-call-active\) \.app-layout/);
  assert.doesNotMatch(performanceCss, /\.tizibane-landing|\.login-page|\.auth-page/);
});

test("Full/Lite control remains compact and responsive without changing existing topbar geometry", () => {
  assert.match(performanceCss, /@media \(max-width: 820px\)/);
  assert.match(performanceCss, /@media \(max-width: 480px\)/);
  assert.match(referenceCss, /\.tizibane-shell-actions\s*\{[\s\S]*?display:\s*flex/);
  assert.match(navigation, /aria-pressed=\{performanceMode === "lite"\}/);
  assert.match(navigation, /NavigationIcon name="zap"/);
  assert.match(navigationIcons, /zap:\s*<path/);
});
