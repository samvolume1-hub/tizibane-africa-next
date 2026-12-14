import { NextResponse } from "next/server";
import {
  spotlightTopics,
  topicProviders,
  parseSpotlightFeed,
  isRelevantSpotlightStory,
  isRecentSpotlightStory,
  deduplicateSpotlightStories,
  type SpotlightFeedItem,
} from "@/lib/spotlight-feed-core";

export const revalidate = 300;

const USER_AGENT = "Mozilla/5.0 (compatible; TIZIBANE-Spotlight/1.2; +https://tizibane-africa-next.onrender.com)";
const FEED_TIMEOUT_MS = 12_000;
const MAX_FEED_BYTES = 512_000;

type Provider = { name: string; url: string };

async function readLimitedText(response: Response) {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (total < MAX_FEED_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    const remaining = MAX_FEED_BYTES - total;
    chunks.push(value.subarray(0, remaining));
    total += Math.min(value.byteLength, remaining);
    if (value.byteLength > remaining) {
      await reader.cancel().catch(() => undefined);
      break;
    }
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(merged);
}

async function fetchProvider(provider: Provider) {
  const startedAt = Date.now();
  try {
    const response = await fetch(provider.url, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9" },
      next: { revalidate: 600 },
      signal: AbortSignal.timeout(FEED_TIMEOUT_MS),
    });
    if (!response.ok) {
      console.warn("[spotlight-feed] provider HTTP failure", { provider: provider.name, status: response.status });
      return { items: [] as SpotlightFeedItem[], ok: false };
    }
    const contentLength = Number(response.headers.get("content-length") || 0);
    if (contentLength > MAX_FEED_BYTES) {
      console.warn("[spotlight-feed] provider response too large", { provider: provider.name, contentLength });
      return { items: [] as SpotlightFeedItem[], ok: false };
    }
    const xml = await readLimitedText(response);
    const items = parseSpotlightFeed(xml, provider.name);
    const looksLikeFeed = /<(?:rss|feed|rdf:RDF)\b/i.test(xml);
    if (!looksLikeFeed) {
      console.warn("[spotlight-feed] provider returned non-feed content", { provider: provider.name, bytes: xml.length });
      return { items: [] as SpotlightFeedItem[], ok: false };
    }
    console.info("[spotlight-feed] provider fetched", { provider: provider.name, status: response.status, parsed: items.length, durationMs: Date.now() - startedAt });
    return { items, ok: items.length > 0 };
  } catch (error) {
    console.warn("[spotlight-feed] provider request failed", {
      provider: provider.name,
      reason: error instanceof Error ? error.name : "unknown",
      durationMs: Date.now() - startedAt,
    });
    return { items: [] as SpotlightFeedItem[], ok: false };
  }
}

async function readTopic(topic: (typeof spotlightTopics)[number]) {
  const googleUrl = "https://news.google.com/rss/search?q=" + encodeURIComponent(topic.query) + "&hl=en-ZM&gl=ZM&ceid=ZM:en";
  const bingUrl = "https://www.bing.com/news/search?q=" + encodeURIComponent(topic.fallbackQuery) + "&format=rss&setlang=en-ZM";
  const providers = topicProviders[topic.id];
  const [directResults, googleResult] = await Promise.all([
    Promise.all(providers.map(fetchProvider)),
    fetchProvider({ name: "Google News", url: googleUrl }),
  ]);
  const primaryResults = [...directResults, googleResult];
  const primaryItems = primaryResults.flatMap((result) => result.items);
  const diagnosticNow = Date.now();
  const primaryRelevant = primaryItems.filter((item) => isRelevantSpotlightStory(topic.id, item));
  const primaryRecent = primaryRelevant.filter((item) => isRecentSpotlightStory(item, diagnosticNow));
  // Only contact the secondary search provider when primary publishers yield no usable current stories.
  const fallbackResults = primaryRecent.length === 0
    ? [await fetchProvider({ name: "Bing News", url: bingUrl })]
    : [];
  const allResults = [...primaryResults, ...fallbackResults];
  const rawItems = [...primaryItems, ...fallbackResults.flatMap((result) => result.items)];
  const relevant = rawItems.filter((item) => isRelevantSpotlightStory(topic.id, item));
  const recent = relevant.filter((item) => isRecentSpotlightStory(item, diagnosticNow));
  const items = deduplicateSpotlightStories(recent);
  const usableProviders = allResults.filter((result) => result.ok).length;
  console.info("[spotlight-feed] topic summary", {
    topic: topic.id,
    serverNow: new Date(diagnosticNow).toISOString(),
    dateCandidates: relevant.slice(0, 8).map((item) => {
      const timestamp = item.publishedAt ? Date.parse(item.publishedAt) : Number.NaN;
      return {
        source: item.source,
        publishedAt: item.publishedAt.slice(0, 100),
        parsedAt: Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : null,
        ageHours: Number.isFinite(timestamp) ? Math.round((diagnosticNow - timestamp) / 3_600_000) : null,
        recent: isRecentSpotlightStory(item, diagnosticNow),
      };
    }),
    providersAttempted: allResults.length,
    providersWithStories: usableProviders,
    parsed: rawItems.length,
    relevant: relevant.length,
    recent: recent.length,
    published: items.length,
  });
  return {
    id: topic.id,
    label: topic.label,
    available: items.length > 0,
    sourceStatus: items.length > 0 ? "available" : usableProviders > 0 ? "no-relevant-stories" : "sources-unavailable",
    items,
  };
}

export async function GET() {
  const feeds = await Promise.all(spotlightTopics.map(readTopic));
  return NextResponse.json(
    { updatedAt: new Date().toISOString(), feeds },
    { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900" } },
  );
}
