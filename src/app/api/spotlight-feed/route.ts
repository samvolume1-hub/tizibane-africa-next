import { isIP } from "node:net";
import { NextResponse } from "next/server";

export const revalidate = 300;

const topics = [
  {
    id: "music-reviews",
    label: "Music Reviews",
    query: 'Zambian music new releases album reviews artist spotlight music videos Zambia when:45d',
    fallbackQuery: 'Zambia Zambian artists music entertainment new songs releases',
  },
  {
    id: "sports-feed",
    label: "Sports Feed",
    query: 'Zambia sports football FAZ Chipolopolo athletics basketball tennis sports news when:45d',
    fallbackQuery: 'Zambia sports news football international sport African football athletics',
  },
  {
    id: "chipata-activities",
    label: "Chipata Activities",
    query: 'Chipata OR "Eastern Province" Zambia community events local development activities when:45d',
    fallbackQuery: '"Chipata" Zambia news OR events OR community OR Eastern Province',
  },
  {
    id: "zambian-politics",
    label: "Zambian Politics",
    query: 'Zambia politics parliament government policy elections public affairs when:45d',
    fallbackQuery: 'Zambia government parliament National Assembly public policy political news',
  },
  {
    id: "learn-trading",
    label: "Learn Online Trading",
    query: 'financial education beginner trading forex stocks investing risk management education when:45d',
    fallbackQuery: 'beginner guide financial markets trading education risk management forex stocks',
  },
  {
    id: "business-hub",
    label: "Business Hub",
    query: 'Zambia business entrepreneurs SMEs markets economy business news when:45d',
    fallbackQuery: 'Zambia Lusaka Chipata small business entrepreneurs enterprise economy markets',
  },
] as const;

const USER_AGENT = "Mozilla/5.0 (compatible; TIZIBANE-Spotlight/1.2; +https://tizibane-africa-next.onrender.com)";
const FEED_TIMEOUT_MS = 10_000;
const MAX_FEED_BYTES = 512_000;
const MAX_CANDIDATES = 60;
const MAX_STORY_AGE_DAYS = 45;

type FeedItem = {
  title: string;
  source: string;
  publishedAt: string;
  summary: string;
  extendedSummary: string;
  articleUrl: string;
};

type Provider = { name: string; url: string };

const musicProviders: Provider[] = [
  { name: "Zambian Music Blog", url: "https://zambianmusicblog.co/feed/" },
  { name: "ZambianPlay", url: "https://zambianplay.com/feed/" },
  { name: "AfroFire", url: "https://afrofire.com/feed/" },
  { name: "Zedhousezambia", url: "https://zedhousezambia.com/feed/" },
];

function decodeXml(value: string) {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .trim();
}

function readTag(xml: string, tag: string) {
  const escapedTag = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = xml.match(new RegExp("<" + escapedTag + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + escapedTag + ">", "i"));
  return match ? decodeXml(match[1]).replace(/<[^>]+>/g, " ").replace(/\\s+/g, " ").trim() : "";
}

function safeHttps(value: string) {
  try {
    const url = new URL(decodeXml(value));
    if (url.protocol !== "https:" || url.username || url.password) return null;
    if (url.port && url.port !== "443") return null;
    const host = url.hostname.toLowerCase();
    if (!host || isIP(host.replace(/^\\[|\\]$/g, "")) || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) return null;
    if (/^(127\\.|10\\.|192\\.168\\.|169\\.254\\.|0\\.)/.test(host) || /^172\\.(1[6-9]|2\\d|3[01])\\./.test(host) || host === "::1" || host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80:")) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function readArticleLink(item: string) {
  const linkTag = item.match(/<link(?:\\s[^>]*)?>([\\s\\S]*?)<\\/link>/i);
  const linkAttribute = item.match(/<link\\b[^>]*\\bhref=["']([^"']+)["'][^>]*\\/?\\s*>/i);
  const guid = item.match(/<guid\\b[^>]*>([\\s\\S]*?)<\\/guid>/i);
  const candidate = linkTag?.[1] || linkAttribute?.[1] || guid?.[1] || "";
  return safeHttps(decodeXml(candidate.replace(/<[^>]+>/g, "").trim()));
}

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

function parseFeed(xml: string, providerName: string): FeedItem[] {
  const entries = [...xml.matchAll(/<(?:item|entry)\\b[^>]*>([\\s\\S]*?)<\\/(?:item|entry)>/gi)]
    .slice(0, MAX_CANDIDATES);
  return entries.map((match) => {
    const item = match[1];
    const articleUrl = readArticleLink(item);
    const title = readTag(item, "title");
    if (!articleUrl || !title) return null;
    const sourceTag = item.match(/<source\\b[^>]*>([\\s\\S]*?)<\\/source>/i);
    const source = sourceTag ? decodeXml(sourceTag[1]).replace(/<[^>]+>/g, "").trim() : providerName;
    const description = readTag(item, "description") || readTag(item, "summary") || readTag(item, "content:encoded") || readTag(item, "content");
    const extended = readTag(item, "content:encoded") || readTag(item, "content") || description;
    return {
      title: title.slice(0, 240),
      source: source.slice(0, 100) || providerName,
      publishedAt: readTag(item, "pubDate") || readTag(item, "published") || readTag(item, "updated"),
      summary: description.slice(0, 900),
      extendedSummary: extended.slice(0, 1800),
      articleUrl,
    } satisfies FeedItem;
  }).filter((item): item is FeedItem => Boolean(item));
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
      return { items: [] as FeedItem[], ok: false };
    }
    const contentLength = Number(response.headers.get("content-length") || 0);
    if (contentLength > MAX_FEED_BYTES) {
      console.warn("[spotlight-feed] provider response too large", { provider: provider.name, contentLength });
      return { items: [] as FeedItem[], ok: false };
    }
    const xml = await readLimitedText(response);
    if (!/<(?:rss|feed|rdf:RDF)\\b/i.test(xml)) {
      console.warn("[spotlight-feed] provider returned non-feed content", { provider: provider.name, bytes: xml.length });
      return { items: [] as FeedItem[], ok: false };
    }
    const items = parseFeed(xml, provider.name);
    console.info("[spotlight-feed] provider fetched", {
      provider: provider.name, status: response.status, parsed: items.length, durationMs: Date.now() - startedAt,
    });
    // An HTTP 200 with an empty or unusable feed is not counted as useful coverage.
    return { items, ok: items.length > 0 };
  } catch (error) {
    console.warn("[spotlight-feed] provider request failed", {
      provider: provider.name,
      reason: error instanceof Error ? error.name : "unknown",
      durationMs: Date.now() - startedAt,
    });
    return { items: [] as FeedItem[], ok: false };
  }
}

function isRecent(item: FeedItem) {
  if (!item.publishedAt) return true;
  const timestamp = Date.parse(item.publishedAt);
  if (!Number.isFinite(timestamp)) return true;
  const age = Date.now() - timestamp;
  return age <= MAX_STORY_AGE_DAYS * 24 * 60 * 60 * 1000 && age >= -24 * 60 * 60 * 1000;
}

function isRelevant(topicId: string, item: FeedItem) {
  const text = (item.title + " " + item.summary).toLowerCase();
  const noise = /casino|betting bonus|loan offer|job vacancy|giveaway|price prediction|guaranteed profit|signals group/.test(text);
  if (noise) return false;
  const rules: Record<string, RegExp> = {
    "music-reviews": /zambia|zambian|zed music|album|single|music|musician|artist|singer|rapper|producer|song|video|concert|afrobeats|afropop|zamrock|gospel|hip.?hop|r.?&.?b|entertainment/,
    "sports-feed": /zambia|zambian|chipolopolo|faz|football|soccer|sport|athletics|basketball|tennis|rugby|cricket|olympic|premier league|afcon/,
    "chipata-activities": /chipata|eastern province|eastern zambia|petauke|katete|sinda|lundazi|nyimba/,
    "zambian-politics": /zambia|zambian|lusaka|parliament|national assembly|government|minister|president|politic|election|policy|cabinet|court/,
    "learn-trading": /trading|forex|foreign exchange|stock market|stocks|shares|investing|investment|financial market|risk management|market analysis|financial education/,
    "business-hub": /zambia|zambian|lusaka|chipata|business|businesses|entrepreneur|enterprise|small business|sme|economy|market|trade|industry/,
  };
  return rules[topicId]?.test(text) ?? false;
}

function deduplicateAndRank(items: FeedItem[], limit = 8) {
  const seen = new Set<string>();
  return items
    .filter((item) => {
      const key = item.articleUrl.replace(/\\/$/, "").toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => (Date.parse(b.publishedAt) || 0) - (Date.parse(a.publishedAt) || 0))
    .slice(0, limit);
}

function searchProviders(topic: (typeof topics)[number]): Provider[] {
  const makeGoogle = (query: string): Provider => ({
    name: "Google News",
    url: "https://news.google.com/rss/search?q=" + encodeURIComponent(query) + "&hl=en-ZM&gl=ZM&ceid=ZM:en",
  });
  const makeBing = (query: string): Provider => ({
    name: "Bing News",
    url: "https://www.bing.com/news/search?q=" + encodeURIComponent(query) + "&format=rss&setlang=en-ZM",
  });
  return [
    makeGoogle(topic.query),
    makeGoogle(topic.fallbackQuery),
    makeBing(topic.fallbackQuery),
  ];
}

async function readTopic(topic: (typeof topics)[number]) {
  const providers = [
    ...(topic.id === "music-reviews" ? musicProviders : []),
    ...searchProviders(topic),
  ];
  const results = await Promise.all(providers.map(fetchProvider));
  const parsed = results.flatMap((result) => result.items);
  const relevant = parsed.filter((item) => isRelevant(topic.id, item));
  const recent = relevant.filter(isRecent);
  const items = deduplicateAndRank(recent);
  console.info("[spotlight-feed] topic summary", {
    topic: topic.id,
    providersAttempted: providers.length,
    providersWithUsableItems: results.filter((result) => result.ok).length,
    parsed: parsed.length,
    relevant: relevant.length,
    recent: recent.length,
    published: items.length,
  });
  return { id: topic.id, label: topic.label, available: items.length > 0, items };
}

export async function GET() {
  const feeds = await Promise.all(topics.map(readTopic));
  return NextResponse.json(
    { updatedAt: new Date().toISOString(), feeds },
    { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900" } },
  );
}
