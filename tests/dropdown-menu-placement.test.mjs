import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
import { calculateViewportMenuPlacement } from "../src/lib/dropdown-menu-placement-geometry.ts";

const viewport = { offsetLeft: 0, offsetTop: 0, width: 390, height: 844 };
const trigger = { top: 100, right: 350, bottom: 140, left: 300, width: 50 };

test("keeps a normal menu below its trigger and caps its width", () => {
  const result = calculateViewportMenuPlacement({ trigger, naturalWidth: 420, naturalHeight: 180, viewport });
  assert.equal(result.side, "bottom");
  assert.equal(result.width, 260);
  assert.equal(result.left, 90);
  assert.equal(result.top, 148);
  assert.equal(result.maxHeight, 180);
});

test("flips a menu above a low trigger when the space above is larger", () => {
  const result = calculateViewportMenuPlacement({
    trigger: { ...trigger, top: 760, bottom: 800 },
    naturalWidth: 220, naturalHeight: 200, viewport,
  });
  assert.equal(result.side, "top");
  assert.equal(result.top, 552);
  assert.equal(result.maxHeight, 200);
});

test("constrains tall menus to the larger available side without leaving the viewport", () => {
  const result = calculateViewportMenuPlacement({
    trigger: { ...trigger, top: 390, bottom: 410 },
    naturalWidth: 240, naturalHeight: 900, viewport: { ...viewport, height: 800 },
  });
  assert.equal(result.side, "bottom");
  assert.equal(result.maxHeight, 372);
  assert.equal(result.top, 418);
  assert.ok(result.top >= 10);
  assert.ok(result.top + result.maxHeight <= 790);
});

test("converts visual viewport coordinates back to layout viewport CSS coordinates", () => {
  const result = calculateViewportMenuPlacement({
    trigger: { top: 500, right: 320, bottom: 540, left: 280, width: 40 },
    naturalWidth: 300, naturalHeight: 200,
    viewport: { offsetLeft: 60, offsetTop: 120, width: 300, height: 500 },
  });
  assert.equal(result.side, "top");
  assert.equal(result.left, 70);
  assert.equal(result.top, 292);
  assert.ok(result.left >= 70);
  assert.ok(result.top >= 130);
  assert.ok(result.left + result.width <= 350);
  assert.ok(result.top + result.maxHeight <= 610);
});

test("keeps an off-screen trigger from pushing its menu outside the visible viewport", () => {
  const result = calculateViewportMenuPlacement({
    trigger: { ...trigger, top: 900, bottom: 940 },
    naturalWidth: 240, naturalHeight: 700, viewport: { ...viewport, height: 600 },
  });
  assert.equal(result.side, "top");
  assert.equal(result.maxHeight, 580);
  assert.equal(result.top, 10);
  assert.ok(result.top + result.maxHeight <= 590);
});

test("uses a narrower cap for report menus and adapts minimum width to tiny screens", () => {
  const report = calculateViewportMenuPlacement({
    trigger, naturalWidth: 320, naturalHeight: 80, viewport, minWidth: 150, maxWidth: 190,
  });
  assert.equal(report.width, 190);
  const tiny = calculateViewportMenuPlacement({
    trigger, naturalWidth: 200, naturalHeight: 80,
    viewport: { offsetLeft: 0, offsetTop: 0, width: 180, height: 360 },
    minWidth: 190, maxWidth: 260,
  });
  assert.equal(tiny.width, 160);
  assert.equal(tiny.left, 10);
});

test("supports centered alignment for a navigation menu trigger", () => {
  const result = calculateViewportMenuPlacement({
    trigger: { top: 700, right: 220, bottom: 740, left: 170, width: 50 },
    naturalWidth: 240, naturalHeight: 100, viewport, alignment: "center",
  });
  assert.equal(result.left, 75);
});


test("portal disclosures close when focus leaves while preserving nested portal branches", () => {
  const portal = readFileSync(resolve(root, "src/components/portal-disclosure-menu.tsx"), "utf8");
  assert.match(portal, /function isFocusWithinDisclosure/);
  assert.match(portal, /event\.relatedTarget/);
  assert.match(portal, /onBlur=\{handleBlur\}/);
  assert.match(portal, /portal\?\.dataset\.portalMenuAncestors\?\.split\(" "\)/);
  assert.match(portal, /ancestors\.includes\(panelRef\.current\.id\)/);
});

test("report dialog traps keyboard focus and restores it to the owning disclosure", () => {
  const report = readFileSync(resolve(root, "src/app/home/report-control.tsx"), "utf8");
  assert.match(report, /returnFocusRef/);
  assert.match(report, /ownerPanel/);
  assert.match(report, /returnTarget\.isConnected/);
  assert.match(report, /focusableSelector/);
  assert.match(report, /event\.key !== "Tab"/);
  assert.match(report, /event\.shiftKey/);
  assert.match(report, /ref=\{dialogRef\}[\s\S]*?role="dialog"[\s\S]*?tabIndex=\{-1\}/);
});


test("report confirmation overlays portal menus without leaking into active calls", () => {
  const dropdown = readFileSync(resolve(root, "src/app/dropdown-menu-refinement.css"), "utf8");
  assert.match(dropdown, /\.tz-menu-viewport-positioned\s*\{[\s\S]*?z-index:\s*12000 !important/);
  assert.match(dropdown, /body:not\(\.tizibane-call-active\) \.report-dialog-backdrop\s*\{[\s\S]*?z-index:\s*13000 !important/);
  assert.match(dropdown, /body\.tizibane-call-active \.report-dialog-backdrop\s*\{[\s\S]*?display:\s*none !important/);
});


test("ordinary scrolling only schedules dropdown positioning when an open menu is tracked", () => {
  const source = readFileSync(resolve(root, "src/components/dropdown-menu-placement.tsx"), "utf8");
  assert.match(source, /const activeMenus = new Set<HTMLElement>\(\)/);
  assert.match(source, /const scheduleForActiveMenus = \(\) => \{\s*if \(activeMenus\.size > 0\) schedule\(\);\s*\}/);
  assert.match(source, /document\.addEventListener\("scroll", scheduleForActiveMenus, true\)/);
  assert.match(source, /visualViewport\?\.addEventListener\("scroll", scheduleForActiveMenus\)/);
  assert.doesNotMatch(source, /document\.addEventListener\("scroll", schedule, true\)/);
  assert.doesNotMatch(source, /visualViewport\?\.addEventListener\("scroll", schedule\)/);
});

test("active dropdowns are refreshed on menu mutations and only tracked menus are repositioned", () => {
  const source = readFileSync(resolve(root, "src/components/dropdown-menu-placement.tsx"), "utf8");
  assert.match(source, /const refreshActiveMenus = \(\) => \{/);
  assert.match(source, /if \(!mutations\.some\(isMenuRelatedMutation\)\) return;\s*refreshActiveMenus\(\);\s*schedule\(\);/);
  assert.match(source, /for \(const menu of activeMenus\) \{\s*if \(!placeMenu\(menu, appRoot\)\) activeMenus\.delete\(menu\);\s*\}/);
  assert.match(source, /window\.addEventListener\("resize", schedule\)/);
  assert.match(source, /visualViewport\?\.addEventListener\("resize", schedule\)/);
});
