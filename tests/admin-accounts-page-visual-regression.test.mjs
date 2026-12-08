import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const pageStyles = readFileSync(new URL("../src/app/admin-accounts-page.css", import.meta.url), "utf8");
const page = readFileSync(new URL("../src/app/home/premium/admin/accounts/page.tsx", import.meta.url), "utf8");
const layout = readFileSync(new URL("../src/app/layout.tsx", import.meta.url), "utf8");
const manager = readFileSync(new URL("../src/components/admin-account-manager.tsx", import.meta.url), "utf8");
const moduleStyles = readFileSync(new URL("../src/components/account-deletion.module.css", import.meta.url), "utf8");

test("Member Account Management route loads its own stylesheet and explicit route scope", () => {
  assert.match(layout, /import "\.\/admin-accounts-page\.css";/);
  assert.match(page, /className="app-layout admin-accounts-layout"/);
  assert.match(pageStyles, /\.app-layout\.admin-accounts-layout/);
});

test("the five Light Mode surfaces share one coordinated palette on tablet and desktop", () => {
  assert.match(pageStyles, /\.app-layout\.admin-accounts-layout[\s\S]*?linear-gradient\(135deg, #f4eff8/);
  assert.match(pageStyles, /\.app-content\.admin-accounts-page > \.settings-welcome[\s\S]*?background: linear-gradient\(125deg, #e9e1f1/);
  assert.match(pageStyles, /> section\[class\*="manager"\][\s\S]*?background: rgba\(242, 237, 247, \.96\)/);
  assert.match(pageStyles, /> div\[class\*="managerHeader"\][\s\S]*?background: #e8e0f0/);
  assert.match(pageStyles, /article\[class\*="account"\][\s\S]*?background: #f8f5fa/);
});

test("global styles target the actual CSS Module-generated account manager classes", () => {
  for (const localClass of ["manager", "managerHeader", "eyebrow", "account", "accountCopy", "protected"]) {
    assert.ok(manager.includes("styles." + localClass), "component must use styles." + localClass);
    assert.ok(moduleStyles.includes("." + localClass), "CSS Module must define ." + localClass);
  }
  for (const selector of [
    'section[class*="manager"]', 'div[class*="managerHeader"]',
    'span[class*="eyebrow"]', 'article[class*="account"]',
    'div[class*="accountCopy"]', 'span[class*="protected"]',
  ]) assert.ok(pageStyles.includes(selector), "missing CSS Module-safe selector: " + selector);
  assert.doesNotMatch(pageStyles, /(?<![\w-])\.manager(?:Header)?\b/);
});

test("Light Mode names, emails, dates and administrator-only labels have readable contrast", () => {
  assert.match(pageStyles, /div\[class\*="accountCopy"\] strong\s*\{[\s\S]*?color: #302638 !important/);
  assert.match(pageStyles, /div\[class\*="accountCopy"\] span\s*\{[\s\S]*?color: #51465d !important/);
  assert.match(pageStyles, /div\[class\*="accountCopy"\] small\s*\{[\s\S]*?color: #62576b !important/);
  assert.match(pageStyles, /span\[class\*="eyebrow"\]\s*\{[\s\S]*?color: #674879 !important/);
});

test("Dark Mode keeps the same hierarchy with bright text on deep surfaces", () => {
  assert.match(pageStyles, /html\[data-theme="dark"\][\s\S]*?\.admin-accounts-layout[\s\S]*?#191522/);
  assert.match(pageStyles, /html\[data-theme="dark"\][\s\S]*?> section\[class\*="manager"\][\s\S]*?background: rgba\(42, 34, 54, \.96\)/);
  assert.match(pageStyles, /html\[data-theme="dark"\][\s\S]*?> div\[class\*="managerHeader"\][\s\S]*?background: #342a43/);
  assert.match(pageStyles, /html\[data-theme="dark"\][\s\S]*?article\[class\*="account"\][\s\S]*?background: #393047/);
  assert.match(pageStyles, /div\[class\*="accountCopy"\] strong[\s\S]*?color: #fff !important/);
});

test("approved small-phone GUI at 600px and below is completely excluded from the overrides", () => {
  assert.match(pageStyles, /^\/\* Desktop and tablet only[\s\S]*?@media \(min-width: 601px\) \{/);
  assert.match(pageStyles, /@media \(min-width: 601px\) \{[\s\S]*html\[data-theme="dark"\]/);
  assert.match(pageStyles, /\n\}\s*$/);
  assert.doesNotMatch(pageStyles, /@media \(max-width:\s*(?:600|540|480)px\)/);
  assert.doesNotMatch(pageStyles, /\.tizibane-mobile-link\s*\{/);
});

test("existing button dimensions, account actions and responsive navigation geometry remain unchanged", () => {
  assert.match(pageStyles, /button\[class\*="secondaryButton"\] \{ min-height: 36px !important/);
  assert.match(pageStyles, /button\[class\*="dangerSmall"\] \{ min-height: 34px !important/);
  assert.match(pageStyles, /button\[class\*="dangerButton"\] \{ min-height: 42px !important/);
  assert.match(page, /<AdminAccountManager \/>/);
  assert.match(manager, /is_current_platform_admin|functions\.invoke/);
  assert.doesNotMatch(pageStyles, /grid-template-columns\s*:/);
  assert.doesNotMatch(pageStyles, /position\s*:\s*(?:fixed|sticky)/);
});

test("all tested text and surface combinations meet WCAG AA 4.5:1", () => {
  const luminance = (hex) => {
    const rgb = hex.match(/[a-f0-9]{2}/gi).map((v) => parseInt(v, 16) / 255);
    const linear = rgb.map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  };
  const contrast = (foreground, background) => {
    const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
    return (values[0] + 0.05) / (values[1] + 0.05);
  };
  for (const [foreground, background] of [
    ["#302638", "#f8f5fa"], ["#51465d", "#f8f5fa"],
    ["#62576b", "#f8f5fa"], ["#674879", "#e8e0f0"],
    ["#f7f1fb", "#393047"], ["#d4c7df", "#393047"],
    ["#e0c8f3", "#342a43"], ["#ffffff", "#393047"],
  ]) assert.ok(contrast(foreground, background) >= 4.5, foreground + " on " + background);
});
