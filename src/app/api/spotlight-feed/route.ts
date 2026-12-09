import { isIP } from "node:net";
import { NextResponse } from "next/server";

export const revalidate = 300;

export const spotlightTopics = [
  { id: "music-reviews", label: "Music Reviews", query: "Zambian music new releases album reviews artist spotlight music videos Zambia", fallbackQuery: "Zambia Zambian music artists new songs albums reviews releases" },
  { id: "sports-feed", label: "Sports Feed", query: "Zambia sports football basketball athletics international sport", fallbackQuery: "Zambian football Chipolopolo Copper Queens ZPL sports news results" },
  { id: "chipata-activities", label: "Chipata Activities", query: "Chipata Eastern Province Zambia community events local development activities", fallbackQuery: "Chipata Zambia Eastern Province events community council local news" },
  { id: "zambian-politics", label: "Zambian Politics", query: "Zambia politics parliament government public policy civic affairs", fallbackQuery: "Zambia government parliament president ministers policy elections political news" },
  { id: "learn-trading", label: "Learn Online Trading", query: "beginner trading education forex stocks investing risk management tutorials", fallbackQuery: "trading for beginners forex education investing basics market education risk management" },
  { id: "business-hub", label: "Business Hub", query: "Zambia business economy entrepreneurs small business markets investment", fallbackQuery: "Zambian business news economy companies entrepreneurs investment trade markets" },
] as const;

export type SpotlightTopicId = (typeof spotlightTopics)[number]["id"];
const USER_AGENT = "Mozilla/5.0 (compatible; TIZIBANE-Spotlight/1.2; +https://tizibane-africa-next.onrender.com)";
const FEED_TIMEOUT_MS = 12_000;
const MAX_FEED_BYTES = 512_000;
const MAX_CANDIDATES = 60;
const MAX_STORY_AGE_DAYS = 60;

type FeedItem = {
  title: string;
  source: string;
  publishedAt: string;
  summary: string;
  extendedSummary: string;
  articleUrl: string;
};
type Provider = { name: string; url: string };

export const topicProviders: Record<SpotlightTopicId, Provider[]> = {
  "music-reviews": [
    { name: "Zambian Music Blog", url: "https://zambianmusicblog.co/feed/" },
    { name: "ZambianPlay", url: "https://zambianplay.com/feed/" },
    { name: "AfroFire", url: "https://afrofire.com/feed/" },
    { name: "Zedhousezambia", url: "https://zedhousezambia.com/feed/" },
  ],
  "sports-feed": [
    { name: "Zambian Sports", url: "https://zambiansports.com/feed/" },
    { name: "ZamFoot", url: "https://zambianfootball.co.zm/feed/" },
    { name: "Mwebantu", url: "https://mwebantu.com/feed/" },
  ],
  "chipata-activities": [
    { name: "Lusaka Star", url: "https://lusakastar.com/feed/" },
    { name: "Mwebantu", url: "https://mwebantu.com/feed/" },
    { name: "News Diggers", url: "https://diggers.news/feed/" },
  ],
  "zambian-politics": [
    { name: "News Diggers", url: "https://diggers.news/feed/" },
    { name: "Mwebantu", url: "https://mwebantu.com/feed/" },
    { name: "Lusaka Times", url: "https://www.lusakatimes.com/feed/" },
    { name: "Zambian Eye Politics", url: "https://zambianeye.com/category/politics/feed/" },
  ],
  "learn-trading": [
    { name: "BabyPips", url: "https://www.babypips.com/feed.rss" },
    { name: "Investopedia", url: "https://feeds-api.dotdashmeredith.com/v1/rss/google/f8466ec3-5044-46bc-94b7-2df65f770eff" },
  ],
  "business-hub": [
    { name: "Zambian Business Times", url: "https://zambianbusinesstimes.com/feed" },
    { name: "Times of Zambia Business", url: "https://times.co.zm/feed/?cat=2" },
    { name: "ZambiaInvest", url: "https://zambiainvest.com/feed/" },
    { name: "Zambian Mining News", url: "https://miningnewszambia.com/feed/" },
    { name: "Zambian Eye Business", url: "https://zambianeye.com/category/business/feed/" },
  ],
};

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
  return safeHttps(candidate.replace(/<[^>]+>/g, "").trim());
}

export async function readLimitedText(response: Response) {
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

export function parseSpotlightFeed(xml: string, providerName: string): FeedItem[] {
  const entries = [...xml.matchAll(/<(?:item|entry)\b[^>]*>([\s\S]*?)<\\/(?:item|entry)>/gi)].slice(0, MAX_CANDIDATES);
  return entries.map((match) => {
    const item = match[1];
    const articleUrl = readArticleLink(item);
    const title = readTag(item, "title");
    if (!articleUrl || !title) return null;
    const sourceTag = item.match(/<source\b[^>]*>([\s\S]*?)<\\/source>/i);
    const source = sourceTag ? decodeXml(sourceTag[1]).replace(/<[^>]+>/g, "").trim() : providerName;
    const summary = (readTag(item, "description") || readTag(item, "summary") || readTag(item, "content:encoded") || readTag(item, "content")).slice(0, 900);
    return {
      title: title.slice(0, 240),
      source: source.slice(0, 100) || providerName,
      publishedAt: readTag(item, "pubDate") || readTag(item, "published") || readTag(item, "updated"),
      summary,
      extendedSummary: (readTag(item, "content:encoded") || readTag(item, "content") || readTag(item, "description") || readTag(item, "summary")).slice(0, 1800),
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
    const items = parseSpotlightFeed(xml, provider.name);
    const looksLikeFeed = /<(?:rss|feed|rdf:RDF)\b/i.test(xml);
    if (!looksLikeFeed) {
      console.warn("[spotlight-feed] provider returned non-feed content", { provider: provider.name, bytes: xml.length });
      return { items: [] as FeedItem[], ok: false };
    }
    console.info("[spotlight-feed] provider fetched", { provider: provider.name, status: response.status, parsed: items.length, durationMs: Date.now() - startedAt });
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

const relevance: Record<SpotlightTopicId, RegExp> = {
  "music-reviews": /zambia|zambian|zed music|zed artist|album|single|music|musician|artist|singer|rapper|producer|song|video|concert|afrobeats|afropop|zamrock|gospel|hip.?hop|r.?&.?b|entertainment/i,
  "sports-feed": /sport|football|soccer|zambia|zambian|chipolopolo|copper queens|zpl|athletics|basketball|tennis|rugby|cricket|coach|league|tournament|championship|fifa|caf|olympic/i,
  "chipata-activities": /chipata|eastern province|eastern provincial|chipata district|chipata council|petauke|katete|lundazi|nyimba|sinda|chadiza|mambwe|chama|zambia/i,
  "zambian-politics": /zambia|zambian|government|president|parliament|minister|cabinet|politic|election|constituency|policy|national assembly|local government|court|governance/i,
  "learn-trading": /trading|forex|foreign exchange|stock market|investing|investment|crypto|cryptocurrency|technical analysis|risk management|trader|broker|market analysis|financial education|portfolio|shares|commodit/i,
  "business-hub": /zambia|zambian|business|entrepreneur|company|companies|economy|economic|investment|trade|market|industry|mining|agriculture|startup|small business|enterprise|export|import|bank|finance/i,
};

export function isRelevantSpotlightStory(topicId: SpotlightTopicId, item: Pick<FeedItem, "title" | "summary">) {
  const text = (item.title + " " + item.summary).toLowerCase();
  if (!relevance[topicId].test(text)) return false;
  if (/betting bonus|casino|loan offer|job vacancy|real estate listing|cryptocurrency giveaway/.test(text)) return false;
  if (topicId === "chipata-activities" && !/chipata|eastern province|petauke|katete|lundazi|nyimba|sinda|chadiza|mambwe|chama/.test(text)) return false;
  return true;
}

export function isRecentSpotlightStory(item: Pick<FeedItem, "publishedAt">, now = Date.now()) {
  if (!item.publishedAt) return true;
  const timestamp = Date.parse(item.publishedAt);
  if (!Number.isFinite(timestamp)) return true;
  const age = now - timestamp;
  return age <= MAX_STORY_AGE_DAYS * 24 * 60 * 60 * 1000 && age >= -24 * 60 * 60 * 1000;
}

export function deduplicateSpotlightStories(items: FeedItem[], limit = 6) {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = item.articleUrl.replace(/\/$/, "").toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).sort((a, b) => {
    const aDate = Date.parse(a.publishedAt) || 0;
    const bDate = Date.parse(b.publishedAt) || 0;
    return bDate - aDate;
  }).slice(0, limit);
}

async function readTopic(topic: (typeof spotlightTopics)[number]) {
  const googleUrl = "https://news.google.com/rss/search?q=" + encodeURIComponent(topic.query) + "&hl=en-ZM&gl=ZM&ceid=ZM:en";
  const bingUrl = "https://www.bing.com/news/search?q=" + encodeURIComponent(topic.fallbackQuery) + "&format=rss&setlang=en-ZM";
  const providers = topicProviders[topic.id];
  const [directResults, googleResult, bingResult] = await Promise.all([
    Promise.all(providers.map(fetchProvider)),
    fetchProvider({ name: "Google News", url: googleUrl }),
    fetchProvider({ name: "Bing News", url: bingUrl }),
  ]);
  const allResults = [...directResults, googleResult, bingResult];
  const rawItems = allResults.flatMap((result) => result.items);
  const relevant = rawItems.filter((item) => isRelevantSpotlightStory(topic.id, item));
  const recent = relevant.filter(isRecentSpotlightStory);
  const items = deduplicateSpotlightStories(recent);
  const usableProviders = allResults.filter((result) => result.ok).length;
  console.info("[spotlight-feed] topic summary", {
    topic: topic.id,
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
