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


const navigation = readFileSync(new URL("../src/components/community-navigation.tsx", import.meta.url), "utf8");
const navigationIcons = readFileSync(new URL("../src/components/navigation-icon.tsx", import.meta.url), "utf8");

test("theme switch is a compact accessible icon-only control and More remains in the top action row", () => {
  assert.match(navigation, /className="tizibane-shell-theme"[\s\S]*?aria-label=\{"Switch to "/);
  assert.match(navigation, /NavigationIcon name=\{theme === "dark" \? "sun" : "moon"\}/);
  assert.match(navigation, /className="tizibane-shell-more"/);
  assert.match(navigation, /<NavigationIcon name="more" \/>/);
  assert.match(navigationIcons, /sun:/);
  assert.match(navigationIcons, /moon:/);
});

test("mobile primary navigation uses a compact round icon-only tab bar with accessible link names", () => {
  assert.match(layout, /\.tizibane-mobile-bar[\s\S]*?border-radius: 25px !important/);
  assert.match(layout, /\.tizibane-mobile-link > span[\s\S]*?display: none !important/);
  assert.match(layout, /\.tizibane-mobile-link svg[\s\S]*?width: 22px !important/);
  assert.match(navigation, /aria-label=\{item\.key === "profile" \? "My Profile" : item\.label\}/);
  assert.match(layout, /\.tizibane-mobile-link\[aria-current="page"\][\s\S]*?linear-gradient\(145deg, #9875bd, #694986\)/);
  assert.match(layout, /html\[data-theme="dark"\][\s\S]*?\.tizibane-mobile-bar[\s\S]*?rgba\(57,43,79,\.97\)/);
});

test("header actions share compact circular dimensions and the top-right More control remains visible on mobile", () => {
  assert.match(layout, /\.tizibane-shell-actions > :is\([\s\S]*?flex: 0 0 38px !important/);
  assert.match(layout, /\.tizibane-shell-theme svg[\s\S]*?width: 18px !important/);
  assert.match(layout, /\.tizibane-shell-more[\s\S]*?border-radius: 50% !important/);
  assert.match(layout, /@media \(max-width: 820px\)[\s\S]*?\.tizibane-shell-actions > :is\([\s\S]*?flex-basis: 34px !important/);
});

test("legacy More-button dimensions cannot override the compact 34px mobile control", () => {
  assert.match(layout, /\.tizibane-shell-topbar \.tizibane-shell-more[\s\S]*?flex: 0 0 38px !important/);
  assert.match(layout, /@media \(max-width: 820px\)[\s\S]*?\.tizibane-shell-topbar \.tizibane-shell-more[\s\S]*?flex-basis: 34px !important/);
});


test("Activity Create Post and toolbar More controls use the approved tactile lavender glass finish", () => {
  assert.match(layout, /\.tizibane-page-create[\s\S]*?linear-gradient\(145deg, #e0d1f0, #b7a0d3 58%, #9c82bf\)/);
  assert.match(layout, /\.tizibane-page-create[\s\S]*?color: #30243f !important/);
  assert.match(layout, /html\[data-theme="dark"\][\s\S]*?\.tizibane-shell-topbar \.tizibane-shell-more[\s\S]*?border-radius: 50% !important/);
  assert.match(layout, /\.tizibane-shell-topbar \.tizibane-shell-more[\s\S]*?linear-gradient\(145deg, #a68bcf, #755b9f 58%, #594579\)/);
});

test("Dark Mode uses the Activity master reference palette throughout authenticated pages only", () => {
  assert.match(layout, /--tz-page: #080e26/);
  assert.match(layout, /linear-gradient\(135deg, #080d24 0%, #0a102c 52%, #080d24 100%\)/);
  assert.match(layout, /linear-gradient\(160deg, rgba\(75, 60, 119, \.98\) 0%, rgba\(61, 48, 99, \.98\) 48%, rgba\(47, 39, 79, \.99\) 100%\)/);
  assert.match(layout, /linear-gradient\(145deg, rgba\(52, 68, 125, \.90\) 0%, rgba\(31, 44, 94, \.94\) 56%, rgba\(27, 38, 82, \.96\) 100%\)/);
  assert.match(layout, /body \.app-layout:has\(> \.tizibane-shell-topbar\) \.app-content/);
  assert.doesNotMatch(layout.slice(layout.lastIndexOf("TIZIBANE Dark Mode master reference")), /body \.welcome-page|body \.login-page/);
});
