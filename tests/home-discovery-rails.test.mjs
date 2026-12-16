import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const home = await readFile(new URL("../src/app/home/page.tsx", import.meta.url), "utf8");
const rail = await readFile(new URL("../src/components/member-discovery-rail.tsx", import.meta.url), "utf8");
const railStyles = await readFile(new URL("../src/components/member-discovery-rail.module.css", import.meta.url), "utf8");
const dashboardStyles = await readFile(new URL("../src/app/home/bolt-dashboard.module.css", import.meta.url), "utf8");
const performanceStyles = await readFile(new URL("../src/app/performance-mode.css", import.meta.url), "utf8");

test("Full and Lite retain global effect suppression while allowing only marked Discover circle shadows", () => {
  assert.match(performanceStyles, /data-performance="full"\],\[data-performance="lite"\]\) body:not\(\.tizibane-call-active\) \.app-layout \*:not\(\.tz-discover-shadow\)[\s\S]*?box-shadow: none !important/);
  assert.match(performanceStyles, /\.app-layout \*::before,[\s\S]*?\.app-layout \*::after \{\s*box-shadow: none !important/);
  assert.match(performanceStyles, /backdrop-filter: none !important/);
  assert.match(performanceStyles, /filter: none !important/);
  assert.match(performanceStyles, /animation: none !important/);
  assert.match(rail, /className=\{`\$\{styles\.avatar\} tz-discover-shadow`\}/);
  assert.match(rail, /className=\{`\$\{styles\.shortcutIcon\} tz-discover-shadow`\}/);
  assert.equal((rail.match(/tz-discover-shadow/g) ?? []).length, 2, "Only member avatars and shortcut circles may bypass the shadow reset");
});

test("Home Feed discovers the newest eligible members using existing profile visibility RLS", () => {
  assert.match(home, /\.gte\("created_at", new Date\(Date\.now\(\) - 14 \* 24 \* 60 \* 60 \* 1000\)/);
  assert.match(home, /\.order\("created_at", \{ ascending: false \}\)\.limit\(60\)/);
  assert.match(home, /\.slice\(0, 12\)/);
  assert.match(home, /\.neq\("id", user\.id\)/);
  assert.match(home, /filter\(\(member\) => !mutedMemberIds\.has\(member\.id\) && !blockedIds\.has\(member\.id\)\)/);
  assert.match(home, /createSignedUrls\(imagePaths, 60 \* 60\)/);
  assert.match(rail, /href=\{\"\/home\/member\/\" \+ member\.id\}/);
  assert.match(home, /DISCOVER/);
});

test("Home Feed places new members first, followed by existing personalised suggestions", () => {
  assert.match(home, /\.slice\(0, 12\)\s*: \[\]/);
  assert.match(home, /\.\.\.newMembers\.map/);
  assert.match(home, /\.\.\.suggestedPeople\.filter\(\(person\) => !newMembers\.some/);
  assert.match(home, /kind: \"new\" as const/);
  assert.match(home, /kind: \"suggested\" as const/);
  assert.match(home, /<MemberDiscoveryRail members=\{/);
});

test("Discover Members rail retains profile actions and supports touch and arrow navigation", () => {
  assert.match(rail, /useRef<HTMLDivElement>/);
  assert.match(rail, /scrollBy\(\{ left: direction \*/);
  assert.match(rail, /Show previous discoveries/);
  assert.match(rail, /Show more discoveries/);
  assert.match(rail, /href=\{\"\/home\/member\/\" \+ member\.id\}/);
  assert.match(railStyles, /border-radius:50%/);
  assert.match(railStyles, /\.avatar\{[^}]*width:84px;height:84px/);
  assert.match(railStyles, /\.avatar\{[^}]*box-shadow:0 8px 18px/);
  assert.match(railStyles, /\.member:hover \.avatar\{[^}]*box-shadow:0 11px 23px/);
  assert.match(railStyles, /data-theme="dark"\]\) \.avatar\{[^}]*box-shadow:0 9px 21px/);
  assert.match(railStyles, /data-theme="dark"\]\) \.member:hover \.avatar\{[^}]*box-shadow:0 12px 26px/);
  // Scroll containers clip descendant shadows at their scrollport edge. Keep enough
  // vertical padding inside the scrollport for normal and hover avatar shadows.
  assert.match(railStyles, /\.rail\{[^}]*overflow-x:auto[^}]*padding:18px 3px 40px/);
  assert.match(railStyles, /@media\(max-width:600px\)[\s\S]*?\.rail\{[^}]*padding:18px 2px 40px/);
  assert.match(dashboardStyles, /\.newFaces\{overflow:visible\}/);
  assert.match(railStyles, /scroll-snap-type:x proximity/);
  assert.match(railStyles, /data-theme=\"dark\"/);
  assert.match(railStyles, /prefers-reduced-motion:reduce/);
  assert.match(rail, /onError=\{\(\) => setImageFailed\(true\)\}/);
  assert.match(rail, /<svg viewBox=\"0 0 48 48\"/);
  assert.match(railStyles, /object-fit:cover/);
  assert.match(railStyles, /padding:0;place-items:center/);
});

test("Discover More keeps all five routes, avatar-sized circles and colourful illustrated icons", () => {
  for (const route of ["/home/connect", "/home/people", "/home/premium", "/home/groups", "/home/events"]) {
    assert.ok(home.includes('href: "' + route + '"'), "Missing existing route " + route);
  }
  for (const label of ["SPOTLIGHT", "EXPLORE", "BUSINESS", "GROUPS", "FUNZONE"]) {
    assert.ok(home.includes('label: "' + label + '"'), "Missing shortcut " + label);
  }
  assert.match(home, /shortcuts=\{\[/);
  assert.match(rail, /shortcuts\.map/);
  assert.match(rail, /<ShortcutIcon name=\{item\.icon\}/);
  for (const icon of ["spotlight", "explore", "business", "groups", "funzone"]) {
    assert.ok(rail.includes('name === "' + icon + '"'), "Missing icon " + icon);
    assert.ok(rail.includes('id="discover-' + icon + '"'), "Missing dedicated colour palette for " + icon);
  }
  assert.match(rail, /fill="#/);
  assert.match(railStyles, /\.avatar\{[^}]*width:84px;height:84px/);
  assert.match(railStyles, /\.shortcutIcon\{[^}]*width:84px;height:84px/);
  assert.match(railStyles, /\.shortcutIcon\{[^}]*box-shadow:0 8px 18px/);
  assert.match(railStyles, /\.shortcut:hover \.shortcutIcon\{[^}]*box-shadow:0 11px 23px/);
  assert.match(railStyles, /data-theme="dark"\]\) \.shortcutIcon\{[^}]*box-shadow:0 9px 21px/);
  assert.match(railStyles, /data-theme="dark"\]\) \.shortcut:hover \.shortcutIcon\{[^}]*box-shadow:0 12px 26px/);
  assert.match(railStyles, /\.avatar\{width:92px;height:92px\}/);
  assert.match(railStyles, /\.shortcutIcon\{width:92px;height:92px\}/);
  assert.match(railStyles, /\.shortcutGlyph\{display:block;width:48px;height:48px/);
  assert.match(railStyles, /font-size:12px;font-weight:700/);
  assert.match(railStyles, /flex-basis:102px;min-height:92px/);
  assert.match(railStyles, /flex-basis:90px;min-height:84px/);
  assert.doesNotMatch(railStyles, /\.shortcut\{[^}]*min-height:104px/);
});
