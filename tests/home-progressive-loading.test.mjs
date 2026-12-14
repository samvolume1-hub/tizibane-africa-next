import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const home = await readFile(new URL("../src/app/home/page.tsx", import.meta.url), "utf8");
const rail = await readFile(new URL("../src/components/home-opportunity-rail.tsx", import.meta.url), "utf8");

test("Home opportunity previews stream independently instead of blocking the main Home query batch", () => {
  assert.match(home, /import \{ Suspense \} from "react"/);
  assert.match(home, /<Suspense fallback=\{<aside className="reference-right-rail"/);
  assert.match(home, /<HomeOpportunityRail \/>/);
  assert.doesNotMatch(home, /groupPreviewResult|eventPreviewResult|featuredGroups|upcomingEvents/);
  assert.doesNotMatch(home, /from\("groups"\)|from\("events"\)/);
});

test("The streamed rail preserves public visibility, event expiry, ordering, limits and destinations", () => {
  assert.match(rail, /\.eq\("visibility", "public"\)/);
  assert.match(rail, /\.eq\("is_public", true\)/);
  assert.match(rail, /\.gte\("ends_at", new Date\(\)\.toISOString\(\)\)/);
  assert.match(rail, /\.order\("created_at", \{ ascending: false \}\)\.limit\(3\)/);
  assert.match(rail, /\.order\("starts_at", \{ ascending: true \}\)\.limit\(2\)/);
  assert.match(rail, /href=\{"\/home\/groups\/" \+ group\.id\}/);
  assert.match(rail, /href=\{"\/home\/events#event-" \+ event\.id\}/);
  assert.match(rail, /Explore all groups/);
  assert.match(rail, /Explore Funzone/);
});

test("Groups and upcoming events remain independent reads within the deferred rail", () => {
  assert.match(rail, /const \[groupResult, eventResult\] = await Promise\.all\(/);
});
