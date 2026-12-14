import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const home = await readFile(new URL("../src/app/home/page.tsx", import.meta.url), "utf8");
const discovery = await readFile(new URL("../src/components/home-member-discovery.tsx", import.meta.url), "utf8");

test("Home member discovery is streamed independently from the feed", () => {
  assert.match(home, /<Suspense fallback=\{<div className="reference-rail-empty" role="status">Loading member discoveries…<\/div>\}>/);
  assert.match(home, /<HomeMemberDiscovery/);
  assert.match(home, /mutedMemberIds=\{\[\.\.\.mutedMemberIds\]\}/);
  assert.match(home, /mutedPreferencesAvailable=\{!preferenceResult\.error\}/);
  assert.doesNotMatch(home, /get_member_discovery_candidates|newMembersResult|friendshipResult|followResult|blockedPeopleResult/);
  assert.doesNotMatch(home, /rankDiscoveryPeople|filterDiscoveryPeople|candidateProfileBatches/);
});

test("The deferred discovery component preserves candidate ranking and relationship exclusions", () => {
  assert.match(discovery, /supabase\.rpc\("get_member_discovery_candidates"\)/);
  assert.match(discovery, /filterDiscoveryPeople\(/);
  assert.match(discovery, /rankDiscoveryPeople\(/);
  assert.match(discovery, /status === "accepted"/);
  assert.match(discovery, /status === "pending"/);
  assert.match(discovery, /followedIds/);
  assert.match(discovery, /mutedIds/);
  assert.match(discovery, /blockedIds/);
  assert.match(discovery, /mutedPreferencesAvailable && !discoverySignalsResult\.error/);
});

test("New-member rules and bounded candidate hydration are retained", () => {
  assert.match(discovery, /Date\.now\(\) - 14 \* 24 \* 60 \* 60 \* 1000/);
  assert.match(discovery, /\.order\("created_at", \{ ascending: false \}\)\.limit\(60\)/);
  assert.match(discovery, /\.filter\(\(member\) => !mutedIds\.has\(member\.id\) && !blockedIds\.has\(member\.id\)\)\.slice\(0, 12\)/);
  assert.match(discovery, /batchStart \+= 800/);
  assert.match(discovery, /Math\.min\(4, Math\.ceil\(\(candidateIds\.length - batchStart\) \/ 200\)\)/);
  assert.match(discovery, /candidateIds\.slice\(start, start \+ 200\)/);
});

test("Discovery avatars are signed in one bounded Storage call and original shortcuts remain", () => {
  assert.match(discovery, /createSignedUrls\(imagePaths, 60 \* 60\)/);
  assert.match(discovery, /label: "SPOTLIGHT"/);
  assert.match(discovery, /label: "EXPLORE"/);
  assert.match(discovery, /label: "BUSINESS"/);
  assert.match(discovery, /label: "GROUPS"/);
  assert.match(discovery, /label: "FUNZONE"/);
  assert.match(discovery, /<MemberDiscoveryRail members=\{railMembers\} shortcuts=\{SHORTCUTS\} \/>/);
});
