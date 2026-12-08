import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const layout = readFileSync(new URL("../src/app/reference-layout.css", import.meta.url), "utf8");
const buttons = readFileSync(new URL("../src/app/global-button-system.css", import.meta.url), "utf8");

test("desktop authenticated sidebar uses a richer purple Liquid Glass surface with readable labels", () => {
  assert.match(layout, /@media \(min-width: 821px\)[\s\S]*?\.tizibane-sidebar[\s\S]*?linear-gradient\(155deg, rgba\(164, 145, 222, \.94\)/);
  assert.match(layout, /\.tizibane-sidebar \.tizibane-nav-group-links \.tizibane-nav-link,[\s\S]*?color: #fbf9ff !important/);
  assert.match(layout, /html\[data-theme="dark"\][\s\S]*?linear-gradient\(150deg, rgba\(64, 48, 103, \.96\)/);
});

test("More destination control overrides global primary-button styling in both themes", () => {
  assert.match(layout, /\.tizibane-shell-topbar \.tizibane-shell-more[\s\S]*?background:[\s\S]*?linear-gradient\(145deg, #a28acb, #765a9f\)/);
  assert.match(layout, /html\[data-theme="dark"\][\s\S]*?\.tizibane-shell-more[\s\S]*?linear-gradient\(145deg, #8d70bd, #59447f\)/);
  assert.match(layout, /@media \(max-width: 820px\)[\s\S]*?\.tizibane-shell-more/);
});

test("account records retain dark readable ink on pale panels in both themes", () => {
  assert.match(layout, /\.admin-accounts-page[\s\S]*?:has\(> button\)[\s\S]*?background: rgba\(255, 252, 255, \.90\) !important/);
  assert.match(layout, /\.admin-accounts-page[\s\S]*?:has\(> button\)[\s\S]*?color: #302638 !important/);
  assert.match(layout, /html\[data-theme="dark"\][\s\S]*?\.admin-accounts-page[\s\S]*?background: rgba\(246, 239, 251, \.96\) !important/);
});

test("Delete/account row actions hug their labels and preserve a 40px minimum target", () => {
  assert.match(layout, /\.admin-accounts-page[\s\S]*?width: fit-content !important/);
  assert.match(layout, /\.admin-accounts-page[\s\S]*?min-height: 40px !important/);
  assert.match(buttons, /width: fit-content !important/);
});

test("targeted styles stay within the authenticated shell and do not recolor the mobile bottom navigation", () => {
  assert.match(layout, /body \.app-layout:has\(> \.tizibane-shell-topbar\)/);
  assert.match(layout, /@media \(min-width: 821px\)/);
  assert.doesNotMatch(layout.slice(layout.lastIndexOf("2026-12-08 targeted account-management")), /\.tizibane-mobile-link\s*\{/);
});

test("authenticated sidebar destination buttons use light-purple glass surfaces with high-contrast labels in both themes", () => {
  assert.match(layout, /\.tizibane-sidebar \.tizibane-nav-group-links \.tizibane-nav-link[\s\S]*?linear-gradient\(112deg, #e8dcf8 0%, #ddcef1 54%, #d4c1ec 100%\)/);
  assert.match(layout, /\.tizibane-sidebar \.tizibane-nav-group-links \.tizibane-nav-link[\s\S]*?color: #38264b !important/);
  assert.match(layout, /html\[data-theme="dark"\][\s\S]*?\.tizibane-sidebar \.tizibane-nav-group-links \.tizibane-nav-link[\s\S]*?linear-gradient\(112deg, #d8c5ef 0%, #cbb4e8 54%, #bea4df 100%\)/);
  assert.match(layout, /\.tizibane-nav-group-links \.tizibane-nav-link\[aria-current="page"\][\s\S]*?font-weight: 750 !important/);
  assert.match(layout, /\.tizibane-nav-group-links \.tizibane-nav-link:hover,[\s\S]*?background:[\s\S]*?#f0e7fc/);
});
