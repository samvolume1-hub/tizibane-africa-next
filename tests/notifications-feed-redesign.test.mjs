import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../src/app/home/notifications/page.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/app/home/notifications/notifications.module.css", import.meta.url), "utf8");
const contrast = readFileSync(new URL("../src/app/text-contrast-overrides.css", import.meta.url), "utf8");

test("notifications are organised into All, Social, Spotlight and Account filters", () => {
  for (const category of ['"all"', '"social"', '"spotlight"', '"account"']) assert.ok(page.includes(category));
  assert.match(page, /aria-label="Filter notifications"/);
  assert.match(page, /categoryOf\(n\)/);
});

test("Spotlight digests show compact summaries and category counts instead of dumping every headline", () => {
  assert.match(page, /Your Spotlight catch-up is ready/);
  assert.match(page, /digestSummary/);
  assert.match(page, /topicChips/);
  assert.match(page, /<details className=\{styles\.storyDetails\}>/);
  assert.match(page, /digestPreview\(/);
  assert.match(page, /seen\.has\(key\)/);
  assert.doesNotMatch(page, /<ul style=\{\{display:"grid"/);
});

test("notification history, unread actions and original destinations remain connected", () => {
  assert.match(page, /markNotificationRead/);
  assert.match(page, /markAllNotificationsRead/);
  assert.match(page, /NotificationDestinationLink/);
  assert.match(page, /\.order\("created_at", \{ ascending: false \}\)/);
  assert.match(page, /\.limit\(100\)/);
});

test("notification feed has responsive Light and Dark glass treatments", () => {
  assert.match(css, /@media \(max-width:600px\)/);
  assert.match(css, /data-theme="dark"/);
  assert.match(css, /\.storyDetails summary \{[^}]*color:#000000/);
  assert.match(css, /\.storyDetails summary \{[^}]*color:#000000 !important;[^}]*-webkit-text-fill-color:#000000 !important/);
  assert.match(css, /\.storyDetails summary > span \{ color:#000000 !important; -webkit-text-fill-color:#000000 !important; \}/);
  assert.match(page, /<details className=\{styles\\.storyDetails\} data-contrast="dark-ink">/, "rendered digest details must expose a stable, unhashed contrast hook");
  assert.match(contrast, /:not\(:where\(\[data-contrast="dark-ink"\], \[data-contrast="dark-ink"\] \*\)\)/, "global dark-mode reset must exempt the stable hook and every descendant");
  assert.match(contrast, /html\\[data-theme="light"\\] body \\.app-layout\\.notifications-page \\[data-contrast="dark-ink"\\] > summary,[\\s\\S]*?color: #000000 !important;[\\s\\S]*?-webkit-text-fill-color: #000000 !important;/, "stable hook must enforce black summary text in both themes");
  assert.match(contrast, /html\\[data-theme="dark"\\] body \\.app-layout\\.notifications-page \\[data-contrast="dark-ink"\\] > summary > span/, "stable hook must explicitly cover the story-count span in Dark Mode");
  assert.doesNotMatch(contrast, /notifications-page \.storyDetails/, "global stylesheet must not depend on a CSS Module's unhashed local class name");
  assert.doesNotMatch(css, /data-theme="dark"\) \.storyDetails summary \{ color:#e4d6ff/);
  assert.match(css, /prefers-reduced-motion:reduce/);
  assert.match(css, /:focus-visible|focus-visible/);
});
