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

test("final Light Mode layer loads after all shared and route-level styles", () => {
  const imports = [...layout.matchAll(/import ["']\.\/([^"']+\.css)["'];/g)].map((match) => match[1]);
  assert.equal(imports.at(-1), "light-mode-consistency.css");
  assert.ok(imports.indexOf("light-mode-consistency.css") > imports.indexOf("admin-accounts-page.css"));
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
  assert.match(css, /@media\\s*\\(min-width:\\s*541px\\)/);
  const rootRules = parsed.nodes.filter((node) => node.type === "rule");
  assert.equal(rootRules.length, 0, "All Light Mode overrides must remain inside the 541px+ guard");
  assert.doesNotMatch(css, /\\.mobile-bottom-nav\\s+a\\[aria-current/);
});

test("small-phone screens are completely excluded and mobile navigation is never targeted", () => {
  const parsed = postcss.parse(css, { from: cssPath });
  const guards = parsed.nodes.filter((node) => node.type === "atrule" && node.name === "media");
  assert.equal(guards.length, 1);
  assert.equal(guards[0].params, "(min-width: 541px)");
  assert.doesNotMatch(css, /mobile-bottom-nav|tizibane-mobile-link|mobile-bar/);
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
