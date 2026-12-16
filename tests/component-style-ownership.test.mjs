import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const postcss = require("postcss");
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const layout = readFileSync(resolve(root, "src/app/layout.tsx"), "utf8");
const ownershipCss = readFileSync(resolve(root, "src/app/component-style-ownership.css"), "utf8");
const legacyCss = [
  "globals.css", "theme.css", "app-polish.css", "calling.css",
  "text-contrast-overrides.css", "wcag-contrast.css", "reference-social-gui.css",
  "global-button-system.css", "middle-content-button-sculpting.css", "liquid-glass-theme.css",
  "reference-layout.css", "performance-mode.css", "admin-accounts-page.css",
  "global-control-sizing.css", "light-mode-consistency.css", "dropdown-menu-refinement.css",
  "responsive-navigation-actions.css", "auth-readability.css", "legacy-webview-layout.css",
  "content-button-system.css", "africa-watermark.css", "appearance-control-polish.css"
];

test("component style ownership stylesheet is the final imported application stylesheet", () => {
  const imports = [...layout.matchAll(/^import\s+["'](.+\.css)["'];?\s*$/gm)].map((match) => match[1]);
  assert.equal(imports.at(-1), "./component-style-ownership.css");
  for (const stylesheet of legacyCss) assert.ok(imports.includes("./" + stylesheet), "Existing stylesheet unexpectedly removed: " + stylesheet);
});

test("desktop sidebar has one explicit shared geometry token contract", () => {
  const parsed = postcss.parse(ownershipCss, { from: "src/app/component-style-ownership.css" });
  const desktop = parsed.nodes.find((node) => node.type === "atrule" && node.params === "(min-width: 821px)");
  assert.ok(desktop, "desktop ownership media query exists");
  const declarations = [];
  desktop.walkDecls((decl) => declarations.push([decl.prop, decl.value]));
  for (const [property, value] of [
    ["--tz-sidebar-control-height", "42px"],
    ["--tz-sidebar-control-radius", "11px"],
    ["--tz-sidebar-control-gap", "9px"],
    ["--tz-sidebar-control-inline-padding", "12px"],
    ["--tz-sidebar-control-bg", "#402957"],
    ["--tz-sidebar-control-text", "#fff"]
  ]) assert.ok(declarations.some(([prop, val]) => prop === property && val === value), property + " contract missing");
  for (const selector of [
    ".tizibane-create-post",
    ".tizibane-nav-groups > .tizibane-nav-link",
    ".tizibane-nav-disclosure-wrap > .tizibane-nav-link",
    ".tizibane-nav-submenu > a"
  ]) assert.ok(ownershipCss.includes(selector), "Shared control missing: " + selector);
});

test("desktop sidebar geometry is identical and independent of interaction states", () => {
  const parsed = postcss.parse(ownershipCss);
  const desktop = parsed.nodes.find((node) => node.type === "atrule" && node.params === "(min-width: 821px)");
  const sharedRule = desktop?.nodes.find((node) => node.type === "rule" && node.selector.includes(".tizibane-create-post") && node.selector.includes(".tizibane-nav-submenu > a"));
  assert.ok(sharedRule, "one shared selector group must own all desktop destinations");
  const values = Object.fromEntries(sharedRule.nodes.filter((node) => node.type === "decl").map((node) => [node.prop, node.value]));
  for (const prop of ["height", "min-height", "max-height", "width", "border-radius", "padding", "gap", "font", "background", "box-shadow"]) {
    assert.ok(values[prop], "shared geometry/style declaration missing: " + prop);
  }
  assert.match(values.height, /--tz-sidebar-control-height/);
  assert.match(values["min-height"], /--tz-sidebar-control-height/);
  assert.match(values["max-height"], /--tz-sidebar-control-height/);
  assert.match(ownershipCss, /:hover[\s\S]*?transform: translateY\(-1px\)/);
  assert.match(ownershipCss, /aria-current="page"/);
});

test("the ownership layer cannot affect Welcome/Login or phone navigation", () => {
  assert.doesNotMatch(ownershipCss, /\.login-page|\.auth-page|\.tizibane-landing/);
  assert.match(ownershipCss, /@media \(min-width: 821px\)/);
  assert.match(ownershipCss, /@media \(max-width: 820px\)/);
  const parsed = postcss.parse(ownershipCss);
  const phone = parsed.nodes.find((node) => node.type === "atrule" && node.params === "(max-width: 820px)");
  assert.ok(phone, "phone preservation boundary exists");
  const declarations = [];
  phone.walkDecls((decl) => declarations.push(decl));
  assert.equal(declarations.length, 0, "phone navigation must remain owned by its existing styles");
});
