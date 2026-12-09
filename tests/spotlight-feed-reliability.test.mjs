import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(path, "utf8");

test("all six Spotlight topics have independent primary and fallback news searches", async () => {
  const route = await read("src/app/api/spotlight-feed/route.ts");
  const topics = [
    ["music-reviews", "Zambian music"],
    ["sports-feed", "Zambia sports"],
    ["chipata-activities", "Chipata"],
    ["zambian-politics", "Zambia politics"],
    ["learn-trading", "financial education"],
    ["business-hub", "Zambia business"],
  ];
  for (const [id, query] of topics) {
    const block = route.slice(route.indexOf('id: "' + id + '"'));
    assert.ok(block.startsWith('id: "' + id + '"'), "missing " + id);
    assert.ok(block.slice(0, block.indexOf("},")).includes("fallbackQuery:"), id + " needs a separate fallback query");
    assert.ok(block.slice(0, block.indexOf("},")).toLowerCase().includes(query.toLowerCase()), id + " needs a topic-specific primary query");
  }
  assert.match(route, /makeGoogle\(topic\.query\)/);
  assert.match(route, /makeGoogle\(topic\.fallbackQuery\)/);
  assert.match(route, /makeBing\(topic\.fallbackQuery\)/);
});

test("all topic providers are parsed, filtered, age-checked and deduplicated before publication", async () => {
  const route = await read("src/app/api/spotlight-feed/route.ts");
  assert.match(route, /Promise\.all\(providers\.map\(fetchProvider\)\)/);
  assert.match(route, /parsed\.filter\(\(item\) => isRelevant\(topic\.id, item\)\)/);
  assert.match(route, /relevant\.filter\(isRecent\)/);
  assert.match(route, /deduplicateAndRank\(recent\)/);
  assert.match(route, /available: items\.length > 0/);
  assert.doesNotMatch(route, /available: anyProviderSucceeded/);
});

test("empty feeds are not counted as successful provider coverage", async () => {
  const route = await read("src/app/api/spotlight-feed/route.ts");
  assert.match(route, /return \{ items, ok: items\.length > 0 \}/);
  assert.match(route, /empty or unusable feed is not counted as useful coverage/);
});

test("Spotlight feed keeps bounded provider requests and rejects unsafe article URLs", async () => {
  const route = await read("src/app/api/spotlight-feed/route.ts");
  assert.match(route, /AbortSignal\.timeout\(FEED_TIMEOUT_MS\)/);
  assert.match(route, /MAX_FEED_BYTES/);
  assert.match(route, /MAX_CANDIDATES/);
  assert.match(route, /url\.protocol !== "https:"/);
  assert.match(route, /url\.username \|\| url\.password/);
  assert.match(route, /isIP\(/);
});

test("Music Reviews retains its dedicated Zambian music publishers", async () => {
  const route = await read("src/app/api/spotlight-feed/route.ts");
  for (const provider of ["Zambian Music Blog", "ZambianPlay", "AfroFire", "Zedhousezambia"]) {
    assert.ok(route.includes(provider), "missing music provider " + provider);
  }
});

test("feed reliability changes preserve all six topic IDs and do not modify the Spotlight presentation", async () => {
  const feed = await read("src/components/spotlight-vertical-feed.tsx");
  const expected = ["music-reviews", "sports-feed", "chipata-activities", "zambian-politics", "learn-trading", "business-hub"];
  for (const id of expected) assert.ok(feed.includes('id: "' + id + '"'), "missing UI topic " + id);
});
