import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const navigation = await readFile(new URL("../src/components/community-navigation.tsx", import.meta.url), "utf8");
const notificationBell = await readFile(new URL("../src/components/notification-bell.tsx", import.meta.url), "utf8");

function assertNavigationLinksDoNotPrefetch(source, label) {
  const links = source.match(/<Link\\b[\\s\\S]*?>/g) ?? [];
  assert.ok(links.length > 0, `${label} should contain navigation links`);
  for (const link of links) {
    assert.match(link, /prefetch=\\{false\\}/, `${label} link should wait until the user requests its route: ${link.slice(0, 120)}`);
  }
}

test("authenticated navigation does not prefetch every destination on initial render", () => {
  assertNavigationLinksDoNotPrefetch(navigation, "Community navigation");
});

test("notification destination loads only when the user opens notifications", () => {
  assertNavigationLinksDoNotPrefetch(notificationBell, "Notification bell");
});
