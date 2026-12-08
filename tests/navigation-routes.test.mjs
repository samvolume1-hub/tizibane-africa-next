import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { navigationGroups, mobileNavigationItems } from "../src/components/navigation-items.ts";

const root = process.cwd();
function collectNavigationItems(items) {
  return items.flatMap((item) => [item, ...collectNavigationItems(item.children ?? [])]);
}

const allItems = navigationGroups.flatMap((group) => collectNavigationItems(group.items));

function collectPageFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = resolve(directory, entry.name);
    if (entry.isDirectory()) return collectPageFiles(fullPath);
    return entry.isFile() && entry.name === "page.tsx" ? [fullPath] : [];
  });
}

test("navigation preserves the current primary groups and grouped More destinations", () => {
  assert.deepEqual(navigationGroups.map((group) => group.label), [
    "MAIN DESTINATIONS",
    "ADMINISTRATION",
  ]);
  assert.deepEqual(navigationGroups[0].items.map((item) => item.key), [
    "home", "groups", "people", "connect",
  ]);
  assert.deepEqual(navigationGroups[0].items[0].children?.map((item) => item.label), [
    "Activity Feed", "Stories", "FUNZONE",
  ]);
  assert.deepEqual(navigationGroups[0].items[3].children?.map((item) => item.label), [
    "Spotlight Home", "Business & Advertising", "Announcements", "Member Profiles",
  ]);
  assert.equal(navigationGroups.at(-1)?.label, "ADMINISTRATION");
  assert.deepEqual(navigationGroups[1].items.map((item) => item.href), [
    "/home/announcements/manage",
    "/home/premium/admin",
    "/home/premium/admin/accounts",
  ]);
  assert.ok(!allItems.some((item) => item.label === "Group Details" || item.label === "Conversations"));
}); 

