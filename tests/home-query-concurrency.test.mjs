import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const home = await readFile(new URL("../src/app/home/page.tsx", import.meta.url), "utf8");

test("Home loads aggregate post signals and both personal history streams concurrently", () => {
  const helperIndex = home.indexOf('const loadOwnHistory = async (source: "reactions" | "comments")');
  const parallelIndex = home.indexOf("const [signalBatches, ownReactionHistory, ownCommentHistory] = await Promise.all([");
  assert.notEqual(helperIndex, -1, "The existing paginated personal-history loader must remain");
  assert.ok(parallelIndex > helperIndex, "All independent reads should be coordinated after defining the loader");

  const parallelBlock = home.slice(parallelIndex, home.indexOf("const signalRows =", parallelIndex));
  assert.match(parallelBlock, /Promise\.all\([\s\S]*get_post_discovery_signals/);
  assert.match(parallelBlock, /loadOwnHistory\("reactions"\)/);
  assert.match(parallelBlock, /loadOwnHistory\("comments"\)/);
  assert.doesNotMatch(parallelBlock, /await loadOwnHistory/);
});

test("Home still loads the full eligible interaction history before ranking and preserves existing error handling", () => {
  assert.match(home, /\.gte\("created_at", interactionHistoryCutoff\)/);
  assert.match(home, /\.range\(offset, offset \+ 499\)/);
  assert.match(home, /signalBatches\.some\(\(batch\) => batch\.error\) \|\| ownReactionHistory\.error \|\| ownCommentHistory\.error/);
  assert.match(home, /rankDiscoveryPosts\(posts,/);
  assert.match(home, /\.slice\(0, 12\)/);
});
