import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { filterDiscoveryPeople, getOtherProfiles, rankDiscoveryPeople, rankDiscoveryPosts, scoreDiscoveryPerson, scoreDiscoveryPost } from "../src/lib/member-discovery.ts";
import { ALLOWED_INTERESTS, saveDiscoveryPreferences, saveProfileAndPreferences, validateProfileDiscoveryInput } from "../src/lib/profile-discovery.ts";

const NOW = Date.parse("2026-11-29T12:00:00.000Z");
const post = (id, body, daysAgo = 1) => ({ id, body, created_at: new Date(NOW - daysAgo * 86400000).toISOString() });


test("people recommendations prioritize mutual connections and relevant shared interests", () => {
  const candidates = [
    { id: "local", display_name: "Local member", location: "Kitwe", bio: "Community volunteer" },
    { id: "football", display_name: "Football member", location: "Lusaka", bio: "I enjoy football and coaching" },
    { id: "mutual", display_name: "Mutual member", location: "Lusaka", bio: "General community member" },
  ];
  const context = {
    interests: ["Sports"],
    location: "Kitwe",
    bio: "Community and local events",
    mutualConnections: new Map([["mutual", 2]]),
  };
  const ranked = rankDiscoveryPeople(candidates, context);
  assert.equal(ranked[0].id, "mutual");
  assert.ok(scoreDiscoveryPerson(candidates[1], context) > scoreDiscoveryPerson(candidates[2], { ...context, mutualConnections: new Map() }));
  const optedIn = { id: "opted-in", display_name: "Opted in", bio: "", discoverable_interests: ["Sports"] };
  const bioOnly = { id: "bio-only", display_name: "Bio only", bio: "football coaching" };
  assert.ok(scoreDiscoveryPerson(optedIn, { interests: ["Sports"] }) > scoreDiscoveryPerson(bioOnly, { interests: ["Sports"] }));
});

test("people recommendation filtering excludes friends, pending requests, follows, mutes and blocks", () => {
  const candidates = ["friend", "pending", "followed", "muted", "blocked", "new"]
    .map((id) => ({ id, display_name: id }));
  const filtered = filterDiscoveryPeople(candidates, new Set(["friend", "pending", "followed", "muted", "blocked"]));
  assert.deepEqual(filtered.map((person) => person.id), ["new"]);
});


test("Other Profiles retains visible friends, pending requests, follows and muted members", () => {
  const directory = ["friend", "pending", "followed", "muted", "new", "recommended"]
    .map((id) => ({ id, display_name: id }));
  const other = getOtherProfiles(directory, new Set(["new"]), new Set(["recommended"]));
  assert.deepEqual(other.map((profile) => profile.id), ["friend", "pending", "followed", "muted"]);
});

test("Home and the People directory share the same discovery ranking engine", async () => {
  const home = await readFile(resolve("src/app/home/page.tsx"), "utf8");
  const directory = await readFile(resolve("src/app/home/people/page.tsx"), "utf8");
  for (const source of [home, directory]) {
    assert.match(source, /rankDiscoveryPeople/);
    assert.match(source, /filterDiscoveryPeople/);
    assert.match(source, /get_member_discovery_candidates/);
  }
});

test("Smart Discovery uses a globally ranked candidate RPC and removes the client-side 150-candidate cutoff", async () => {
  const migration = await readFile(resolve("supabase/migrations/20261201142025_smart_discovery_relevance_and_engagement.sql"), "utf8");
  const scaleMigration = await readFile(resolve("supabase/migrations/20261201142301_smart_discovery_candidate_scale_indexes.sql"), "utf8");
  const unboundedMigration = await readFile(resolve("supabase/migrations/20261201150430_smart_discovery_remove_candidate_ceiling.sql"), "utf8");
  const home = await readFile(resolve("src/app/home/page.tsx"), "utf8");
  const directory = await readFile(resolve("src/app/home/people/page.tsx"), "utf8");
  assert.match(migration, /create or replace function public\.get_member_discovery_candidates\(\)/i);
  assert.match(migration, /interests_discoverable/);
  assert.match(migration, /order by rc\.relevance_score desc/i);
  assert.match(migration, /interests_discoverable boolean not null default false/i);
  assert.match(unboundedMigration, /create or replace function private\.get_member_discovery_candidates\(\)/i);
  assert.match(unboundedMigration, /order by rc\.relevance_score desc/i);
  assert.doesNotMatch(unboundedMigration, /limit\s+1000/i);
  assert.match(home, /candidateProfileBatches/);
  assert.match(directory, /candidateProfileBatches/);
  assert.match(home, /get_member_discovery_candidates/);
  assert.match(directory, /get_member_discovery_candidates/);
  assert.doesNotMatch(home + directory, /slice\(0,\s*150\)/);
});

test("Home post discovery pages a 90-day pool and learns from a wider private interaction history", async () => {
  const migration = await readFile(resolve("supabase/migrations/20261201142025_smart_discovery_relevance_and_engagement.sql"), "utf8");
  const scaleMigration = await readFile(resolve("supabase/migrations/20261201142301_smart_discovery_candidate_scale_indexes.sql"), "utf8");
  const home = await readFile(resolve("src/app/home/page.tsx"), "utf8");
  assert.match(home, /postFreshnessCutoff/);
  assert.match(home, /const postSnapshotAt = new Date\(\)\.toISOString\(\)/);
  assert.match(home, /while \(hasMorePosts && !postCandidateLoadError\)/);
  assert.match(home, /const pageOffsets = \[nextOffset, nextOffset \+ 100, nextOffset \+ 200, nextOffset \+ 300\]/);
  assert.match(home, /Promise\.all\(pageOffsets\.map\(loadPostPage\)\)/);
  assert.match(home, /\.range\(offset, offset \+ 99\)/);
  assert.doesNotMatch(home, /offset < 1000/);
  assert.match(home, /365 \* 24 \* 60 \* 60 \* 1000/);
  assert.match(home, /for \(let offset = 0; ; offset \+= 500\)/);
  assert.match(home, /\.range\(offset, offset \+ 499\)/);
  assert.match(home, /historyPostBatches/);
  assert.match(home, /signalBatches/);
  assert.doesNotMatch(home, /\.limit\(500\)/);
  assert.match(home, /get_post_discovery_signals/);
  assert.match(home, /commentCounts\[post\.id\] = postEngagement\.get\(post\.id\)\?\.commentCount/);
  assert.match(home, /commentCounts\[post\.id\] \?\? 0/);
  assert.match(home, /\.order\("id", \{ ascending: true \}\)/);
  assert.match(migration, /security invoker/i);
  assert.match(migration, /cardinality\(p_post_ids\) between 1 and 500/i);
  assert.match(scaleMigration, /idx_post_reactions_user_created_post/);
  assert.match(scaleMigration, /idx_comments_post_created_desc/);
  assert.match(scaleMigration, /idx_comments_author_created_post/);
});


test("Smart Discovery batches profile hydration and precomputes learned history once per ranking pass", async () => {
  const home = await readFile(resolve("src/app/home/page.tsx"), "utf8");
  const directory = await readFile(resolve("src/app/home/people/page.tsx"), "utf8");
  const ranking = await readFile(resolve("src/lib/member-discovery.ts"), "utf8");
  assert.match(home, /batchStart \+= 800/);
  assert.match(home, /Math\.min\(4, Math\.ceil\(\(discoveryCandidateIds\.length - batchStart\) \/ 200\)\)/);
  assert.match(home, /discoveryCandidateIds\.slice\(start, start \+ 200\)/);
  assert.match(directory, /batchStart\s*\+=\s*800/);
  assert.match(directory, /candidateIds\.slice\(start, start \+ 200\)/);
  assert.match(ranking, /collectLearnedInterestWords/);
  assert.match(ranking, /learnedWords: collectLearnedInterestWords/);
});

test("mutual-connection discovery RPC is private internally and exposed through an invoker wrapper", async () => {
  const migration = await readFile(resolve("supabase/migrations/20261201124940_smart_discovery_mutual_signals.sql"), "utf8");
  const boundary = await readFile(resolve("supabase/migrations/20261201125232_smart_discovery_private_rpc_boundary.sql"), "utf8");
  assert.match(migration, /private\.can_view_profile\(p\.id\)/);
  assert.match(migration, /private\.is_blocked_between/);
  assert.match(boundary, /create or replace function private\.get_member_discovery_signals\(\)/i);
  assert.match(boundary, /security definer/i);
  assert.match(boundary, /set search_path = ''/i);
  assert.match(boundary, /create or replace function public\.get_member_discovery_signals\(\)[\s\S]*security invoker/i);
  assert.match(boundary, /revoke all on function public\.get_member_discovery_signals\(\) from public, anon/i);
  assert.match(boundary, /grant execute on function public\.get_member_discovery_signals\(\) to authenticated/i);
  assert.doesNotMatch(boundary, /get_member_discovery_signals\([^)]*uuid/i);
});


test("directory search remains available when recommendation-only data fails", async () => {
  const directory = await readFile(resolve("src/app/home/people/page.tsx"), "utf8");
  assert.match(directory, /const coreError = friendResult\.error \|\| followResult\.error \|\| blockedResult\.error \|\| preferenceResult\.error/);
  assert.match(directory, /const eligibleCandidates = filterDiscoveryPeople\(candidateProfiles\.map\(withDiscoverySignals\), excludedIds\)/);
  assert.match(directory, /const eligibleDirectory = filterDiscoveryPeople\(directoryProfiles\.map\(withDiscoverySignals\), excludedIds\)/);
  assert.match(directory, /const recommendationSource = eligibleCandidates\.length \? eligibleCandidates : eligibleDirectory/);
  assert.match(directory, /const searchResult = q/);
});

test("mutual discovery migrations keep the definer helper private from the start", async () => {
  const initial = await readFile(resolve("supabase/migrations/20261201124940_smart_discovery_mutual_signals.sql"), "utf8");
  const boundary = await readFile(resolve("supabase/migrations/20261201125232_smart_discovery_private_rpc_boundary.sql"), "utf8");
  const finalGuard = await readFile(resolve("supabase/migrations/20261201130100_smart_discovery_mutual_visibility_guard.sql"), "utf8");
  assert.match(initial, /create or replace function private\.get_member_discovery_signals\(\)/i);
  assert.doesNotMatch(initial, /create or replace function public\.get_member_discovery_signals\(\)/i);
  assert.match(boundary, /security invoker/i);
  for (const migration of [boundary, finalGuard]) {
    assert.match(migration, /private\.can_view_profile\(/);
    assert.match(migration, /from public\.blocked_users b/i);
    assert.match(migration, /b\.blocker_id = p\.id/);
    assert.match(migration, /b\.blocked_id = p\.id/);
  }
});

test("interest keywords match complete words, not accidental substrings", () => {
  const music = post("music", "A new Zambian music album and singer announced");
  const unrelated = post("other", "The sportsmanship of the community is admirable");
  assert.ok(scoreDiscoveryPost(music, { interests: ["Music"], now: NOW }) > scoreDiscoveryPost(unrelated, { interests: ["Music"], now: NOW }));
});

test("different member interest combinations produce different recommendation order", () => {
  const posts = [
    post("music", "Music artist releases a new album"),
    post("sports", "Football team wins the match"),
    post("tech", "Technology developer launches a new app"),
  ];
  const musicOrder = rankDiscoveryPosts(posts, { interests: ["Music"], now: NOW }).map((item) => item.id);
  const sportsOrder = rankDiscoveryPosts(posts, { interests: ["Sports"], now: NOW }).map((item) => item.id);
  const techOrder = rankDiscoveryPosts(posts, { interests: ["Technology"], now: NOW }).map((item) => item.id);
  assert.equal(musicOrder[0], "music");
  assert.equal(sportsOrder[0], "sports");
  assert.equal(techOrder[0], "tech");
  assert.notDeepEqual(musicOrder, sportsOrder);
});

test("country and each location segment add their documented score", () => {
  const baseline = post("base", "A community gathering is happening today");
  const country = post("country", "A community gathering is happening in Zambia today");
  const location = post("location", "A community gathering is happening in Chipata today");
  const context = { now: NOW };
  assert.equal(scoreDiscoveryPost(country, { ...context, country: "Zambia" }) - scoreDiscoveryPost(baseline, { ...context, country: "Zambia" }), 2.5);
  assert.equal(scoreDiscoveryPost(location, { ...context, location: "Chipata, Eastern Province" }) - scoreDiscoveryPost(baseline, { ...context, location: "Chipata, Eastern Province" }), 3);
});

test("missing or empty preferences are safe and retain freshness ordering", () => {
  const older = post("older", "A general community post", 8);
  const newer = post("newer", "Another general community post", 1);
  assert.doesNotThrow(() => rankDiscoveryPosts([older, newer], undefined));
  assert.equal(rankDiscoveryPosts([older, newer], { interests: [], country: "", location: "", now: NOW })[0].id, "newer");
});

test("aggregated engagement and member interaction history influence post ranking", () => {
  const interacted = post("interacted", "Zambian football community tournament");
  const similar = post("similar", "Football tournament updates for Chipata");
  const different = post("different", "Music album review and singer interview");
  const engagement = new Map([["similar", {
    reactionCount: 20, commentCount: 8, memberReacted: true, memberCommented: false,
  }]]);
  const ranked = rankDiscoveryPosts([different, similar], {
    interests: [], engagement, memberId: "member-1",
    reactions: [{ post_id: "interacted", user_id: "member-1" }],
    posts: [interacted],
    now: NOW,
  });
  assert.equal(ranked[0].id, "similar");
});

test("reactions and comments teach lightweight content-word overlap", () => {
  const liked = post("liked", "Zambian football community tournament");
  const similar = post("similar", "Football tournament updates for Chipata");
  const different = post("different", "Music album review and singer interview");
  const context = { interests: [], reactions: [{ post_id: "liked", user_id: "member-1" }], comments: [], memberId: "member-1", now: NOW };
  assert.ok(scoreDiscoveryPost(similar, { ...context, posts: [liked, similar, different] }) > scoreDiscoveryPost(different, { ...context, posts: [liked, similar, different] }));
});

test("profile validation accepts optional fields and rejects invalid selections", () => {
  const valid = { displayName: "Sam", bio: "", location: "", country: "", interests: [], visibility: "public" };
  assert.equal(validateProfileDiscoveryInput(valid), null);
  assert.equal(validateProfileDiscoveryInput({ ...valid, interests: ALLOWED_INTERESTS.slice(0, 13) }), "Choose up to 12 valid interests.");
  assert.equal(validateProfileDiscoveryInput({ ...valid, interests: ["Not a real interest"] }), "Choose up to 12 valid interests.");
  assert.equal(validateProfileDiscoveryInput({ ...valid, country: "x".repeat(81) }), "Your country must be 80 characters or fewer.");
});

test("profile save orchestration stops after a failed profile write", async () => {
  let preferencesCalled = false;
  const result = await saveProfileAndPreferences(async () => ({ ok: false, code: "42501" }), async () => {
    preferencesCalled = true;
    return { ok: true };
  });
  assert.equal(result.status, "profile_failed");
  assert.equal(preferencesCalled, false);
});

test("profile save orchestration reports preference failure without claiming full success", async () => {
  const result = await saveProfileAndPreferences(async () => ({ ok: true }), async () => ({ ok: false }));
  assert.equal(result.status, "preferences_failed");
});

test("profile save orchestration confirms success only after both writes", async () => {
  const order = [];
  const result = await saveProfileAndPreferences(async () => { order.push("profile"); return { ok: true }; }, async () => {
    order.push("preferences");
    return { ok: true };
  });
  assert.equal(result.status, "saved");
  assert.deepEqual(order, ["profile", "preferences"]);
});

test("discovery preferences upsert uses the authenticated member id and confirms a returned row", async () => {
  let captured;
  const supabase = { from(table) {
    assert.equal(table, "member_discovery_preferences");
    return { upsert(values, options) {
      captured = { values, options };
      return { select() { return { async maybeSingle() { return { data: { user_id: values.user_id }, error: null }; } }; } };
    } };
  } };
  const result = await saveDiscoveryPreferences(supabase, "member-1", ["Music", "Sports"], "Zambia", true);
  assert.equal(result.ok, true);
  assert.equal(captured.values.user_id, "member-1");
  assert.deepEqual(captured.values.interests, ["Music", "Sports"]);
  assert.equal(captured.values.country, "Zambia");
  assert.equal(captured.values.interests_discoverable, true);
  assert.deepEqual(captured.options, { onConflict: "user_id" });
});

test("preference save is not reported as successful when Supabase returns no row or an error", async () => {
  const noRow = { from: () => ({ upsert: () => ({ select: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }) };
  const failed = { from: () => ({ upsert: () => ({ select: () => ({ maybeSingle: async () => ({ data: null, error: { message: "denied" } }) }) }) }) };
  assert.equal((await saveDiscoveryPreferences(noRow, "member-1", [], "")).ok, false);
  assert.equal((await saveDiscoveryPreferences(failed, "member-1", [], "")).ok, false);
});

test("Spotlight uses six calm, distinct, accessible carousels and retains every supplied image", async () => {
  const source = await readFile(resolve("src/components/spotlight-vertical-feed.tsx"), "utf8");
  const css = await readFile(resolve("src/components/spotlight-vertical-feed.module.css"), "utf8");
  const profileCss = await readFile(resolve("src/app/home/profile/profile-discovery.module.css"), "utf8");
  const topicBlock = source.match(/const topics: Topic\[\] = \[(.*?)\n\];/s)?.[1] ?? "";
  const topicIds = [...topicBlock.matchAll(/id: "([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(topicIds, ["music-reviews", "sports-feed", "chipata-activities", "zambian-politics", "learn-trading", "business-hub"]);
  const motionStyles = [...topicBlock.matchAll(/motion: "([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(motionStyles, ["fade", "slide", "rise", "reveal", "zoom", "drift"]);
  const imagePaths = [...topicBlock.matchAll(/"\/images\/([^"]+)"/g)].map((match) => decodeURIComponent(match[1]));
  assert.ok(imagePaths.length >= 20, "expected all supplied carousel images");
  for (const imagePath of imagePaths) assert.ok(existsSync(resolve("public/images", imagePath)), "missing Spotlight image: " + imagePath);
  assert.match(source, /role="group" aria-label=\{topic\.label \+ " photo carousel"\} tabIndex=\{0\}/);
  assert.match(source, /loading=\{index === 0 && imageIndex === 0 \? "eager" : "lazy"\}/);
  assert.match(source, /const HOLD_MS = 4600/);
  assert.match(source, /const TRANSITION_MS = 700/);
  assert.match(source, /const INTERACTION_PAUSE_MS = 7000/);
  assert.match(source, /new IntersectionObserver/);
  assert.match(source, /prefers-reduced-motion: reduce/);
  assert.match(source, /data-carousel-step/);
  assert.match(source, /pointerup/);
  assert.match(source, /ArrowRight/);
  assert.match(css, /object-fit:contain/);
  assert.match(css, /transition:opacity 680ms ease/);
  assert.match(css, /touch-action:pan-y/);
  assert.match(css, /data-carousel-style="fade"/);
  assert.match(css, /data-carousel-style="slide"/);
  assert.match(css, /data-carousel-style="rise"/);
  assert.match(css, /data-carousel-style="reveal"/);
  assert.match(css, /data-carousel-style="zoom"/);
  assert.match(css, /data-carousel-style="drift"/);
  assert.ok(!css.includes("scroll-snap-type:x mandatory"), "continuous scroll snapping must not return");
  assert.ok(profileCss.includes("@media (max-width: 540px)"));
  assert.match(profileCss, /grid-template-columns: 1fr/);
  for (const token of ["--line", "--gold2", "--muted", "--text"]) assert.ok(profileCss.includes("var(" + token + ")"));
});


test("Find People renders separate New Users, People You May Know, Other Profiles and top-level search sections", async () => {
  const directory = await readFile(resolve("src/app/home/people/page.tsx"), "utf8");
  assert.match(directory, /section\("New Users", "Recently joined", newUsers/);
  assert.match(directory, /section\("People You May Know", "Suggested connections", recommendations/);
  assert.match(directory, /section\("Other Profiles", "Explore the community", otherProfiles/);
  assert.match(directory, /role="search"/);
  assert.match(directory, /id="people-query"/);
});

test("Find People falls back to visible directory profiles when recommendation candidates are empty or unavailable", async () => {
  const directory = await readFile(resolve("src/app/home/people/page.tsx"), "utf8");
  assert.match(directory, /const eligibleCandidates = filterDiscoveryPeople\(candidateProfiles\.map\(withDiscoverySignals\), excludedIds\)/);
  assert.match(directory, /const eligibleDirectory = filterDiscoveryPeople\(directoryProfiles\.map\(withDiscoverySignals\), excludedIds\)/);
  assert.match(directory, /const recommendationSource = eligibleCandidates\.length \? eligibleCandidates : eligibleDirectory/);
  assert.match(directory, /\.order\("created_at", \{ ascending: false \}\)\.limit\(160\)/);
  assert.match(directory, /const newUsers = q \? \[\] : directoryProfiles/);
  assert.match(directory, /getOtherProfiles\(directoryProfiles, newUserIds, recommendationIds\)/);
  assert.doesNotMatch(directory, /const otherProfiles[\s\S]*?!excludedIds\.has/);
});

test("Find People styling is isolated in a responsive light/dark CSS module", async () => {
  const css = await readFile(resolve("src/app/home/people/people.module.css"), "utf8");
  const globals = await readFile(resolve("src/app/globals.css"), "utf8");
  assert.match(css, /\.peopleDiscoveryPage/);
  assert.match(css, /background: linear-gradient\(125deg, #fff 0%, #faf7fd 58%, #f1ebf7 100%\)/);
  assert.match(css, /html\[data-theme="dark"\]/);
  assert.match(css, /grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/);
  assert.match(css, /@media \(max-width: 980px\)/);
  assert.match(css, /@media \(max-width: 600px\)/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /people-search-label/);
  assert.match(css, /person-card-tag/);
  assert.doesNotMatch(css, /#ffc3df|#f19bc4|#fff0f7|#f8d8e9/i);
  assert.doesNotMatch(globals, /FIND PEOPLE — focused rebuild/);
  assert.doesNotMatch(globals, /\.people-discovery-page\s*\{/);
});


test("Home-only ranked discovery RPC mirrors the complete JavaScript people score and returns profile data directly", async () => {
  const migration = await readFile(resolve("supabase/migrations/20261214125000_home_ranked_member_discovery.sql"), "utf8");
  const sharedMigration = await readFile(resolve("supabase/migrations/20261201142025_smart_discovery_relevance_and_engagement.sql"), "utf8");
  assert.match(migration, /create or replace function private\\.get_home_member_discovery_ranked_candidates\\(\\)/i);
  assert.match(migration, /create or replace function public\\.get_home_member_discovery_suggestions\\(\\)/i);
  assert.match(migration, /security definer/i);
  assert.match(migration, /security invoker/i);
  assert.match(migration, /private\\.can_view_profile\\(p\\.id\\)/);
  assert.match(migration, /private\\.is_blocked_between\\(c\\.id, p\\.id\\)/);
  assert.match(migration, /f\\.status in \\('accepted'::public\\.friendship_status, 'pending'::public\\.friendship_status\\)/);
  assert.match(migration, /f\\.follower_id = c\\.id and f\\.followed_id = p\\.id/);
  assert.match(migration, /mp\\.owner_id = c\\.id and mp\\.member_id = p\\.id and mp\\.muted = true/);
  assert.match(migration, /interests_discoverable/);
  assert.match(migration, /mutual_connections \\* 8/);
  assert.match(migration, /count\\(\\*\\)::numeric \\* 5/);
  assert.match(migration, /count\\(\\*\\)::numeric \\* 2/);
  assert.match(migration, /then 3 else 0/);
  assert.match(migration, /least\\([\\s\\S]*?, 6\\) \\* 0\\.5/);
  assert.match(migration, /display_name collate "en-US-x-icu" asc/i);
  assert.match(migration, /limit 12/i);
  assert.match(migration, /avatar_path/);
  assert.match(migration, /relevance_score/);
  assert.doesNotMatch(migration.slice(migration.indexOf("create or replace function private.get_home_member_discovery_ranked_candidates"), migration.indexOf("revoke all on function private.get_home_member_discovery_ranked_candidates")), /limit\\s+12/i);
  assert.match(migration, /revoke all on function private\\.get_home_member_discovery_ranked_candidates\\(\\) from public, anon/i);
  assert.match(migration, /grant execute on function public\\.get_home_member_discovery_suggestions\\(\\) to authenticated/i);
  assert.match(sharedMigration, /create or replace function public\\.get_member_discovery_candidates\\(\\)/i);
  assert.doesNotMatch(sharedMigration, /get_home_member_discovery_suggestions/);
});

test("people ranking formula handles empty preferences, hidden interests, keyword matches, repeated words, location and the top-12 boundary", () => {
  const emptyContext = { interests: [], location: "", bio: "", mutualConnections: new Map() };
  const emptyCandidate = { id: "empty", display_name: "Empty", bio: "", location: "", discoverable_interests: [] };
  assert.equal(scoreDiscoveryPerson(emptyCandidate, emptyContext), 0);

  const hiddenInterest = { id: "hidden", display_name: "Hidden", bio: "football football coaching", location: "Kitwe", discoverable_interests: [] };
  const visibleInterest = { id: "visible", display_name: "Visible", bio: "football football coaching", location: "Kitwe", discoverable_interests: ["Sports"] };
  const context = { interests: ["Sports"], location: "Kitwe", bio: "football football football coaching coaching coaching music music music", mutualConnections: new Map() };
  assert.equal(scoreDiscoveryPerson(hiddenInterest, context), 2 + 3 + 1);
  assert.equal(scoreDiscoveryPerson(visibleInterest, context), 5 + 2 + 3 + 1);
  assert.equal(scoreDiscoveryPerson({ ...visibleInterest, bio: "football football football football football football football football" }, context), 5 + 2 + 3 + 0.5);

  const equalNames = [
    { id: "z", display_name: "Alex", bio: "" },
    { id: "a", display_name: "ALEX", bio: "" },
  ];
  const sorted = rankDiscoveryPeople(equalNames, emptyContext);
  assert.deepEqual(sorted.map((person) => person.id), equalNames.slice().sort((a, b) => a.display_name.localeCompare(b.display_name)).map((person) => person.id));

  const candidates = Array.from({ length: 14 }, (_, index) => ({
    id: String(index).padStart(2, "0"),
    display_name: "Member " + index,
    bio: index === 13 ? "football coach" : "",
    discoverable_interests: [],
  }));
  const ranked = rankDiscoveryPeople(candidates, { interests: ["Sports"] }).slice(0, 12);
  assert.equal(ranked.length, 12);
  assert.equal(ranked[0].id, "13");
  assert.deepEqual(ranked, rankDiscoveryPeople(candidates, { interests: ["Sports"] }).slice(0, 12));
});
