import { isIP } from "node:net";

export const spotlightTopics = [
  { id: "music-reviews", label: "Music Reviews", query: "Zambian music new releases album reviews artist spotlight music videos Zambia", fallbackQuery: "Zambia Zambian music artists new songs albums reviews releases" },
  { id: "sports-feed", label: "Sports Feed", query: "Zambia sports football basketball athletics international sport", fallbackQuery: "Zambian football Chipolopolo Copper Queens ZPL sports news results" },
  { id: "chipata-activities", label: "Chipata Activities", query: "Chipata Eastern Province Zambia community events local development activities", fallbackQuery: "Chipata Zambia Eastern Province events community council local news" },
  { id: "zambian-politics", label: "Zambian Politics", query: "Zambia politics parliament government public policy civic affairs", fallbackQuery: "Zambia government parliament president ministers policy elections political news" },
  { id: "learn-trading", label: "Learn Online Trading", query: "beginner trading education forex stocks investing risk management tutorials", fallbackQuery: "trading for beginners forex education investing basics market education risk management" },
  { id: "business-hub", label: "Business Hub", query: "Zambia business economy entrepreneurs small business markets investment", fallbackQuery: "Zambian business news economy companies entrepreneurs investment trade markets" },
] as const;

export type SpotlightTopicId = (typeof spotlightTopics)[number]["id"];
export type SpotlightFeedItem = {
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
  const escapedTag = tag.replace(/[.*+?^\${}()|[\]\\]/g, "\\$&");
  const match = xml.match(new RegExp("<" + escapedTag + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + escapedTag + ">", "i"));
  return match ? decodeXml(match[1]).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() : "";
}

function safeHttps(value: string) {
  try {
    const url = new URL(decodeXml(value));
    if (url.protocol !== "https:" || url.username || url.password) return null;
    if (url.port && url.port !== "443") return null;
    const host = url.hostname.toLowerCase();
    if (!host || isIP(host.replace(/^\[|\]$/g, "")) || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) return null;
    if (/^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host) || host === "::1" || host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80:")) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function readArticleLink(item: string) {
  const linkTag = item.match(/<link(?:\s[^>]*)?>([\s\S]*?)<\/link>/i);
  const linkAttribute = item.match(/<link\b[^>]*\bhref=["']([^"']+)["'][^>]*\/?\s*>/i);
  const guid = item.match(/<guid\b[^>]*>([\s\S]*?)<\/guid>/i);
  const candidate = linkTag?.[1] || linkAttribute?.[1] || guid?.[1] || "";
  return safeHttps(candidate.replace(/<[^>]+>/g, "").trim());
}

export function parseSpotlightFeed(xml: string, providerName: string): SpotlightFeedItem[] {
  const entries = [...xml.matchAll(/<(?:item|entry)\b[^>]*>([\s\S]*?)<\/(?:item|entry)>/gi)].slice(0, 60);
  return entries.map((match) => {
    const item = match[1];
    const articleUrl = readArticleLink(item);
    const title = readTag(item, "title");
    if (!articleUrl || !title) return null;
    const sourceTag = item.match(/<source\b[^>]*>([\s\S]*?)<\/source>/i);
    const source = sourceTag ? decodeXml(sourceTag[1]).replace(/<[^>]+>/g, "").trim() : providerName;
    const summary = (readTag(item, "description") || readTag(item, "summary") || readTag(item, "content:encoded") || readTag(item, "content")).slice(0, 900);
    return {
      title: title.slice(0, 240),
      source: source.slice(0, 100) || providerName,
      publishedAt: readTag(item, "pubDate") || readTag(item, "published") || readTag(item, "updated"),
      summary,
      extendedSummary: (readTag(item, "content:encoded") || readTag(item, "content") || readTag(item, "description") || readTag(item, "summary")).slice(0, 1800),
      articleUrl,
    } satisfies SpotlightFeedItem;
  }).filter((item): item is SpotlightFeedItem => Boolean(item));
}

const relevance: Record<SpotlightTopicId, RegExp> = {
  "music-reviews": /zed music|zed artist|album|single|music|musician|artist|singer|rapper|producer|song|video|concert|afrobeats|afropop|zamrock|gospel|hip.?hop|r.?&.?b|entertainment/i,
  "sports-feed": /sport|football|soccer|chipolopolo|copper queens|zpl|athletics|basketball|tennis|rugby|cricket|coach|league|tournament|championship|fifa|caf|olympic/i,
  "chipata-activities": /chipata|eastern province|eastern provincial|chipata district|chipata council|petauke|katete|lundazi|nyimba|sinda|chadiza|mambwe|chama|zambia/i,
  "zambian-politics": /government|president|parliament|minister|cabinet|politic|election|constituency|policy|national assembly|local government|governance/i,
  "learn-trading": /trading|forex|foreign exchange|stock market|investing|investment|crypto|cryptocurrency|technical analysis|risk management|trader|broker|market analysis|financial education|portfolio|shares|commodit/i,
  "business-hub": /business|entrepreneur|company|companies|economy|economic|investment|trade|market|industry|mining|agriculture|startup|small business|enterprise|export|import|bank|finance/i,
};

export function isRelevantSpotlightStory(topicId: SpotlightTopicId, item: Pick<SpotlightFeedItem, "title" | "summary">) {
  const text = (item.title + " " + item.summary).toLowerCase();
  if (!relevance[topicId].test(text)) return false;
  if (/betting bonus|casino|loan offer|job vacancy|real estate listing|cryptocurrency giveaway/.test(text)) return false;
  if (topicId === "chipata-activities" && !/chipata|eastern province|petauke|katete|lundazi|nyimba|sinda|chadiza|mambwe|chama/.test(text)) return false;
  return true;
}

export function isRecentSpotlightStory(item: Pick<SpotlightFeedItem, "publishedAt">, now = Date.now()) {
  if (!item.publishedAt) return true;
  const timestamp = Date.parse(item.publishedAt);
  if (!Number.isFinite(timestamp)) return true;
  const age = now - timestamp;
  return age <= 60 * 24 * 60 * 60 * 1000 && age >= -24 * 60 * 60 * 1000;
}

export function deduplicateSpotlightStories(items: SpotlightFeedItem[], limit = 6) {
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
