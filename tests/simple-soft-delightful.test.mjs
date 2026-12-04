import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const postcss = require("postcss");
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const css = readFileSync(resolve(root, "src/app/approved-palette-overrides.css"), "utf8");
const layout = readFileSync(resolve(root, "src/app/layout.tsx"), "utf8");

test("the canonical Dark Mode stylesheet parses and loads after every legacy stylesheet", () => {
  const parsed = postcss.parse(css, { from: "src/app/approved-palette-overrides.css" });
  assert.ok(parsed.nodes.length > 0);
  const imports = [...layout.matchAll(/import ["']\.\/([^"']+\.css)["'];/g)].map(match => match[1]);
  assert.equal(imports.at(-1), "approved-palette-overrides.css");
  assert.ok(imports.includes("theme.css"));
  assert.ok(imports.includes("reference-social-gui.css"));
  assert.ok(imports.includes("globals.css"));
});

test("all theme selectors stay inside the authenticated app and exclude public auth and Jitsi", () => {
  const parsed = postcss.parse(css);
  parsed.walkRules(rule => {
    for (const selector of rule.selectors) {
      assert.match(selector, /\.app-layout/, "Selector escapes authenticated app: " + selector);
      assert.doesNotMatch(selector, /tizibane-landing|auth-wrap|login-page|\.auth-card/);
      assert.match(selector, /body:not\(\.tizibane-call-active\)/, "Selector must exclude active Jitsi call UI: " + selector);
    }
  });
});

test("the exact supplied bright blue-lavender-pink palette is present", () => {
  for (const token of [
    "--tz-bg-base: #AEB9F4", "--tz-bg-blue: #8FA7EF",
    "--tz-bg-lavender: #B9B3F3", "--tz-bg-purple: #C7A9F2",
    "--tz-bg-pink: #E4B5F0", "--tz-blue: #7899EB",
    "--tz-blue-light: #A5B9F7", "--tz-purple: #A18BEF",
    "--tz-purple-light: #C0A7F5", "--tz-lavender: #D0C2FA",
    "--tz-pink: #E7B4EF", "--tz-text-primary: #FFFFFF",
    "--tz-text-secondary: #F4F2FF", "--tz-text-muted: #E8E8FF"
  ]) assert.ok(css.includes(token), "Missing reference token: " + token);
});

test("the authenticated app background reproduces the supplied luminous gradient without dark overlays", () => {
  assert.match(css, /rgba\(225,190,255,0\.36\)/);
  assert.match(css, /rgba\(144,174,255,0\.30\)/);
  assert.match(css, /rgba\(222,186,249,0\.30\)/);
  assert.match(css, /linear-gradient\(135deg, #AAB9F4 0%, #A6B0F1 45%, #C0B2F1 100%\)/);
  assert.doesNotMatch(css, /rgba\(0,\s*0,\s*0|#(?:101010|171717|202020)\b/i);
  assert.doesNotMatch(css, /brightness\s*\(|contrast\s*\(|saturate\s*\(/i);
});

test("glass cards retain the original translucency, blur, border and soft shadow", () => {
  assert.match(css, /rgba\(255,255,255,0\.18\)/);
  assert.match(css, /rgba\(255,255,255,0\.09\)/);
  assert.match(css, /border: 1px solid rgba\(255,255,255,0\.28\)/);
  assert.match(css, /blur\(18px\) saturate\(115%\)/);
  assert.match(css, /0 4px 14px rgba\(104,115,205,0\.08\)/);
  assert.doesNotMatch(css, /background:\s*#(?:101010|171717|202020)\b/i);
});

test("navigation colours change without changing navigation geometry or destinations", () => {
  const parsed = postcss.parse(css);
  const forbiddenGeometry = new Set([
    "display", "position", "width", "height", "min-height", "max-width",
    "grid-template-columns", "grid-column", "grid-row", "flex", "flex-direction",
    "gap", "padding", "margin", "top", "left", "right", "bottom"
  ]);
  parsed.walkRules(rule => {
    if (!/navigation|reference-topbar|reference-right-rail/.test(rule.selector)) return;
    rule.walkDecls(decl => assert.ok(!forbiddenGeometry.has(decl.prop), "Navigation geometry changed: " + decl.prop));
  });
  assert.match(css, /linear-gradient\(135deg, #AE96F5, #9277EB\)/);
  assert.match(css, /rgba\(255,255,255,0\.17\)/);
});

test("buttons, inputs, white typography and icons follow the reference treatment", () => {
  assert.match(css, /background: rgba\(255,255,255,0\.16\) !important/);
  assert.match(css, /background: rgba\(255,255,255,0\.13\) !important/);
  assert.match(css, /rgba\(255,255,255,0\.82\)/);
  assert.match(css, /color: #FFFFFF !important/);
  assert.match(css, /color: #E8E8FF !important/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /feature-danger-button/);
  assert.match(css, /body:not\(\.tizibane-call-active\)/);
});

test("the supplied mobile breakpoints change only card corner treatment", () => {
  assert.match(css, /@media \(max-width: 768px\)/);
  assert.match(css, /@media \(max-width: 420px\)/);
  assert.doesNotMatch(css, /@media[^{}]*\{[^}]*grid-template-columns|@media[^{}]*\{[^}]*display:\s*(?:grid|flex)/s);
});

test("the canonical Dark Mode does not introduce app-wide filters, image overlays or motion", () => {
  assert.doesNotMatch(css, /(?:^|[;{])\\s*filter\\s*:/im);
  assert.doesNotMatch(css, /brightness\s*\(|contrast\s*\(/i);
  assert.match(css, /\.reference-story-shade\s*\{\s*background:\s*transparent !important/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
});
