import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const home = await readFile(new URL("../src/app/home/page.tsx", import.meta.url), "utf8");
const styles = await readFile(new URL("../src/app/home/bolt-dashboard.module.css", import.meta.url), "utf8");

test("Home Feed discovers the newest eligible members using existing profile visibility RLS", () => {
  assert.match(home, /\.gte\("created_at", new Date\(Date\.now\(\) - 14 \* 24 \* 60 \* 60 \* 1000\)/);
  assert.match(home, /\.order\("created_at", \{ ascending: false \}\)\.limit\(60\)/);
  assert.match(home, /\.slice\(0, 12\)/);
  assert.match(home, /\.neq\("id", user\.id\)/);
  assert.match(home, /filter\(\(member\) => !mutedMemberIds\.has\(member\.id\) && !blockedIds\.has\(member\.id\)\)/);
  assert.match(home, /createSignedUrls\(imagePaths, 60 \* 60\)/);
  assert.match(home, /href=\{"\/home\/member\/" \+ member\.id\}/);
  assert.match(home, /NEW TO TIZIBANE/);
});

test("Home Feed removes the Overview summary while preserving the hero and New to TIZIBANE discovery", () => {
  assert.equal(home.includes("<h2>Overview</h2>"), false);
  assert.equal(home.includes("dashboardStyles.metrics"), false);
  assert.ok(home.includes("Connect and grow."));
  assert.ok(home.includes("NEW TO TIZIBANE"));
  assert.ok(home.includes("dashboardStyles.newFaces"));
});
});

test("Discover More links to the five existing TIZIBANE destinations", () => {
  for (const route of ["/home/connect", "/home/people", "/home/premium", "/home/groups", "/home/events"]) {
    assert.ok(home.includes('href: "' + route + '"'), "Missing existing route " + route);
  }
  for (const label of ["SPOTLIGHT", "EXPLORE", "BUSINESS", "GROUPS", "FUNZONE"]) {
    assert.ok(home.includes('label: "' + label + '"'), "Missing shortcut " + label);
  }
  assert.match(home, /DISCOVER MORE/);
});

test("Discovery rails scroll horizontally and retain responsive dark-theme styling", () => {
  assert.match(styles, /\.newFacesRail,\.discoverMoreRail\s*\{[^}]*overflow-x:\s*auto/s);
  assert.match(styles, /@media\(max-width:\s*600px\)/);
  assert.match(styles, /data-theme="dark"/);
  assert.match(styles, /prefers-reduced-motion:\s*reduce/);
});
