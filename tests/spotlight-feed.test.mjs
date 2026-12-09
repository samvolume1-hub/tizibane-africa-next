import test from "node:test";
import assert from "node:assert/strict";
import {
  spotlightTopics,
  topicProviders,
  parseSpotlightFeed,
  isRelevantSpotlightStory,
  isRecentSpotlightStory,
  deduplicateSpotlightStories,
} from "../src/lib/spotlight-feed-core.ts";

const story = (title, articleUrl, publishedAt = "2026-12-08T10:00:00Z", summary = "") => ({
  title, source: "Test Publisher", publishedAt, summary, extendedSummary: summary, articleUrl,
});

test("all six Spotlight topics have independent direct sources and dual news-search fallbacks", async () => {
  assert.equal(spotlightTopics.length, 6);
  for (const topic of spotlightTopics) {
    assert.ok(topicProviders[topic.id].length >= 2, topic.id + " needs at least two direct providers");
    assert.ok(topic.query.length > 10);
    assert.ok(topic.fallbackQuery.length > 10);
  }
  const route = await (await import("node:fs/promises")).readFile("src/app/api/spotlight-feed/route.ts", "utf8");
  assert.match(route, /name: "Google News"/);
  assert.match(route, /name: "Bing News"/);
  assert.match(route, /primaryRecent\.length === 0/);
  assert.match(route, /available: items\.length > 0/);
  assert.match(route, /sourceStatus: items\.length > 0 \? "available" : usableProviders > 0 \? "no-relevant-stories" : "sources-unavailable"/);
});

test("RSS and Atom parser extracts secure article links, dates and summaries", () => {
  const rss = `<?xml version="1.0"?><rss version="2.0"><channel><item><title>Chipolopolo prepare for qualifiers</title><link>https://sports.example/news/1</link><pubDate>Tue, 08 Dec 2026 10:00:00 GMT</pubDate><description><![CDATA[Zambia football update]]></description></item></channel></rss>`;
  const items = parseSpotlightFeed(rss, "Example");
  assert.equal(items.length, 1);
  assert.equal(items[0].title, "Chipolopolo prepare for qualifiers");
  assert.equal(items[0].articleUrl, "https://sports.example/news/1");
  assert.match(items[0].summary, /Zambia football update/);
  const atom = `<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Market education basics</title><link rel="alternate" href="https://learn.example/lesson/1"/><updated>2026-12-08T10:00:00Z</updated><summary>Risk management for beginners</summary></entry></feed>`;
  assert.equal(parseSpotlightFeed(atom, "Atom Source")[0].articleUrl, "https://learn.example/lesson/1");
});

test("RSS parser rejects non-HTTPS and malformed article destinations", () => {
  const rss = `<rss><channel><item><title>Unsafe</title><link>http://unsafe.example/story</link></item><item><title>Missing link</title></item></channel></rss>`;
  assert.deepEqual(parseSpotlightFeed(rss, "Example"), []);
});

test("topic relevance keeps stories in their intended Spotlight sections", () => {
  assert.equal(isRelevantSpotlightStory("sports-feed", story("Zambia football league confirms fixtures", "https://a.example/1")), true);
  assert.equal(isRelevantSpotlightStory("sports-feed", story("Zambia cabinet announces budget", "https://a.example/2")), false);
  assert.equal(isRelevantSpotlightStory("chipata-activities", story("Chipata council announces community event", "https://a.example/3")), true);
  assert.equal(isRelevantSpotlightStory("chipata-activities", story("Lusaka business expansion", "https://a.example/4")), false);
  assert.equal(isRelevantSpotlightStory("zambian-politics", story("Parliament debates new public policy", "https://a.example/5")), true);
  assert.equal(isRelevantSpotlightStory("zambian-politics", story("Zambian football league results", "https://a.example/6")), false);
  assert.equal(isRelevantSpotlightStory("learn-trading", story("Beginner forex risk management guide", "https://a.example/7")), true);
  assert.equal(isRelevantSpotlightStory("business-hub", story("Zambian mining investment expands", "https://a.example/8")), true);
  assert.equal(isRelevantSpotlightStory("music-reviews", story("New Zed artist releases gospel single", "https://a.example/9")), true);
});

test("Spotlight recency accepts undated items and rejects stale or future-dated stories", () => {
  const now = Date.parse("2026-12-09T00:00:00Z");
  assert.equal(isRecentSpotlightStory({ publishedAt: "" }, now), true);
  assert.equal(isRecentSpotlightStory({ publishedAt: "2026-11-01T00:00:00Z" }, now), true);
  assert.equal(isRecentSpotlightStory({ publishedAt: "2026-01-01T00:00:00Z" }, now), false);
  assert.equal(isRecentSpotlightStory({ publishedAt: "2026-12-12T00:00:00Z" }, now), false);
});

test("Spotlight story ranking deduplicates article URLs and returns newest stories first", () => {
  const items = [
    story("Older", "https://publisher.example/older", "2026-12-01T00:00:00Z"),
    story("Newest", "https://publisher.example/newest", "2026-12-08T00:00:00Z"),
    story("Duplicate", "https://publisher.example/newest/", "2026-12-07T00:00:00Z"),
  ];
  const result = deduplicateSpotlightStories(items, 6);
  assert.deepEqual(result.map((item) => item.title), ["Newest", "Older"]);
});
