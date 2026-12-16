import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const postcss = require("postcss");
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const cssPath = "src/app/light-mode-consistency.css";
const css = readFileSync(resolve(root, cssPath), "utf8");
const layout = readFileSync(resolve(root, "src/app/layout.tsx"), "utf8");

test("Light Mode, watermark and final scoped Appearance layers retain their intended cascade order", () => {
  const imports = [...layout.matchAll(/import ["']\.\/([^"']+\.css)["'];/g)].map((match) => match[1]);
  assert.equal(imports.at(-3), "africa-watermark.css");
  assert.equal(imports.at(-2), "appearance-control-polish.css");
  assert.equal(imports.at(-1), "component-style-ownership.css");
  assert.ok(imports.indexOf("africa-watermark.css") > imports.indexOf("content-button-system.css"));
  assert.ok(imports.indexOf("content-button-system.css") > imports.indexOf("responsive-navigation-actions.css"));
  assert.ok(imports.indexOf("content-button-system.css") > imports.indexOf("light-mode-consistency.css"));
  assert.ok(imports.indexOf("light-mode-consistency.css") > imports.indexOf("admin-accounts-page.css"));
  assert.ok(imports.indexOf("responsive-navigation-actions.css") > imports.indexOf("light-mode-consistency.css"));
  assert.ok(imports.includes("liquid-glass-theme.css"));
  assert.ok(imports.includes("reference-layout.css"));
});

test("Light Mode uses the approved pale white, lavender, pale-blue and restrained blush palette", () => {
  for (const token of ["#fbf9fd", "#edf0fb", "#f7edf4", "#292436", "#625a70", "#675184"]) {
    assert.ok(css.includes(token), "Missing approved Light Mode token: " + token);
  }
  assert.match(css, /linear-gradient\(135deg,#fbf9fd 0%,#f5f1fa 52%,#edf0fb 100%\)/);
});

test("the correction is Light-only and cannot override Dark Mode or active calls", () => {
  const parsed = postcss.parse(css, { from: cssPath });
  parsed.walkRules((rule) => {
    for (const selector of rule.selectors) {
      assert.match(selector, /^html:not\(\[data-theme="dark"\]\) body:not\(\.tizibane-call-active\) \.app-layout/);
      assert.doesNotMatch(selector, /tizibane-landing|login-page|auth-page|auth-wrap/);
    }
  });
});

test("existing responsive geometry, component sizing and navigation placement are not changed", () => {
  const parsed = postcss.parse(css, { from: cssPath });
  const forbidden = new Set([
    "display", "position", "width", "height", "min-width", "max-width",
    "min-height", "max-height", "padding", "margin", "gap", "grid-template-columns",
    "grid-template-rows", "flex", "order", "inset", "top", "right", "bottom", "left"
  ]);
  parsed.walkDecls((decl) => assert.ok(!forbidden.has(decl.prop), "Unexpected geometry declaration: " + decl.prop));
  const guards = parsed.nodes.filter((node) => node.type === "atrule" && node.name === "media");
  assert.deepEqual(
    guards.map((guard) => guard.params).sort(),
    ["(max-width: 540px)", "(min-width: 541px)", "(min-width: 541px) and (max-width: 820px)"].sort(),
    "Light Mode may add a small-phone surface treatment, but must keep responsive geometry unchanged"
  );
  assert.doesNotMatch(css, /\.tizibane-mobile-link|\.tizibane-mobile-bar|\.tizibane-mobile-more-panel/);
});

test("small phones keep their approved layout while receiving only the Light Mode surface treatment", () => {
  const parsed = postcss.parse(css, { from: cssPath });
  const phoneGuard = parsed.nodes.find((node) => node.type === "atrule" && node.name === "media" && node.params === "(max-width: 540px)");
  assert.ok(phoneGuard, "Expected the explicit small-phone Light Mode surface layer");
  const forbidden = new Set([
    "display", "position", "width", "height", "min-width", "max-width",
    "min-height", "max-height", "padding", "margin", "gap", "grid-template-columns",
    "grid-template-rows", "flex", "order", "inset", "top", "right", "bottom", "left"
  ]);
  phoneGuard.walkDecls((decl) => assert.ok(!forbidden.has(decl.prop), "Small-phone styling must not change geometry: " + decl.prop));
  const selectors = [];
  phoneGuard.walkRules((rule) => selectors.push(...rule.selectors));
  assert.ok(selectors.some((selector) => selector.includes(".mobile-bottom-nav")), "The approved phone navigation may receive surface styling");
  assert.doesNotMatch(selectors.join(" "), /tizibane-mobile-link|tizibane-mobile-bar|tizibane-mobile-more-panel/);
});

test("TIZIBANE typography is Lora Bold for headings and Inter for interface copy", () => {
  assert.match(css, /font-family: "Lora", Georgia, serif !important/);
  assert.match(css, /font-family: "Inter", sans-serif !important/);
  assert.match(css, /font-family: "Cormorant Garamond", Georgia, serif !important/);
  assert.match(css, /font-family: "Great Vibes", cursive !important/);
});

test("profile cover photography and story media are not recoloured or filtered", () => {
  assert.doesNotMatch(css, /\.profile-page-hero\s*\{/);
  assert.doesNotMatch(css, /\.immersive-story-card\s*\{/);
  assert.doesNotMatch(css, /(?:^|[;{}]\s*)filter\s*:/);
});
