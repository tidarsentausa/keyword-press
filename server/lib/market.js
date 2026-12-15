import { TtlCache } from './cache.js';
import { parseRss } from './rss.js';
import { buildIntentConfig, localeData } from './locale.js';
import { extractTopics } from '../../shared/text.js';

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const cache = new TtlCache({ ttlMs: 5 * 60 * 1000, maxEntries: 300 });
const inflight = new Map();

function hostOfUrl(value) {
  try {
    return new URL(value).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

/** Publisher domain for a feed item: <source url> first, then the item link. */
function hostOf(item) {
  return hostOfUrl(item.sourceUrl || item.link);
}

/** Optional web SERP provider: a self-hosted SearXNG instance with JSON output enabled. */
function searxBase() {
  const raw = (process.env.SEARX_URL || '').trim();
  if (!raw) return '';
  try {
    const url = new URL(raw);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
    return `${url.origin}${url.pathname.replace(/\/$/, '')}`;
  } catch {
    return '';
  }
}

async function fetchNews(q, lang, country, timeoutMs = 12000) {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=${encodeURIComponent(`${lang}-${country}`)}&gl=${encodeURIComponent(country)}&ceid=${encodeURIComponent(`${country}:${lang}`)}`;
  const response = await fetch(url, {
    headers: {
      'User-Agent': BROWSER_UA,
      Accept: 'application/rss+xml, application/xml;q=0.9, text/xml;q=0.8, */*;q=0.5',
      'Accept-Language': `${lang};q=0.9, en;q=0.8`,
    },
    redirect: 'follow',
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error(`Google News responded with HTTP ${response.status}`);
  return parseRss(await response.text()).map((item) => ({
    ...item,
    // Google News titles end with " - Publisher"; strip it so topic extraction stays clean.
    title:
      item.source && item.title.endsWith(` - ${item.source}`)
        ? item.title.slice(0, -(item.source.length + 3)).trim()
        : item.title,
  }));
}

async function fetchWeb(q, lang, timeoutMs = 8000) {
  const base = searxBase();
  if (!base) return [];
  const url = `${base}/search?q=${encodeURIComponent(q)}&format=json&language=${encodeURIComponent(lang)}`;
  const response = await fetch(url, {
    headers: { 'User-Agent': BROWSER_UA, Accept: 'application/json' },
    redirect: 'follow',
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error(`SearXNG responded with HTTP ${response.status}`);
  const data = await response.json();
  const results = Array.isArray(data?.results) ? data.results : [];
  return results
    .filter((entry) => entry && typeof entry.url === 'string' && typeof entry.title === 'string' && entry.title.trim())
    .slice(0, 20)
    .map((entry) => ({
      title: entry.title.trim(),
      link: entry.url,
      description: typeof entry.content === 'string' ? entry.content.trim() : '',
      pubDate: typeof entry.publishedDate === 'string' ? entry.publishedDate : '',
      source: typeof entry.source === 'string' ? entry.source : '',
      sourceUrl: '',
    }));
}

/**
 * Trending vs evergreen, based on how much of the news feed was published in the last 72 hours.
 * Returns "neutral" when there are too few news items to judge.
 */
function analyzeTrend(news) {
  const recent = news.slice(0, 20);
  const cutoff = Date.now() - 4320 * 60 * 1000;
  let fresh = 0;
  for (const item of recent) {
    if (!item.pubDate) continue;
    const published = new Date(item.pubDate).getTime();
    if (!Number.isNaN(published) && published > cutoff) fresh += 1;
  }
  if (recent.length > 3) return fresh / recent.length > 0.3 ? 'trending' : 'evergreen';
  return 'neutral';
}

/** Coverage/SERP DNA: easy-win (UGC) domains, title patterns and opportunity level. */
function analyzeSerp(items, config, ugcDomains) {
  const total = items.length || 1;
  const year = new Date().getFullYear().toString();
  const counts = { useNumbers: 0, useYear: 0, useBrackets: 0, isQuestion: 0, isListicle: 0, isGuide: 0 };
  const easyWins = [];
  let titleLength = 0;

  for (const item of items) {
    const title = item.title || '';
    const lower = title.toLowerCase();
    const host = hostOf(item);
    titleLength += title.length;
    if (host && ugcDomains.some((domain) => host.includes(domain))) easyWins.push(host);
    if (/\d+/.test(title)) counts.useNumbers += 1;
    if (title.includes(year)) counts.useYear += 1;
    if (/[\[\]()]/.test(title)) counts.useBrackets += 1;
    if (config.serp.question.some((word) => lower.includes(word)) || title.includes('?')) counts.isQuestion += 1;
    if (/^\d+/.test(title) && config.serp.best.some((word) => lower.includes(word))) counts.isListicle += 1;
    if (config.serp.guide.some((word) => lower.includes(word))) counts.isGuide += 1;
  }

  const pct = (value) => Math.round((value / total) * 100);
  let opportunityLevel = 'low';
  if (easyWins.length > 0) opportunityLevel = 'high';
  else if (items.length < 5) opportunityLevel = 'medium';

  return {
    opportunityLevel,
    easyWins: Array.from(new Set(easyWins)),
    titlePatterns: {
      useNumbers: pct(counts.useNumbers),
      useYear: pct(counts.useYear),
      useBrackets: pct(counts.useBrackets),
      isQuestion: pct(counts.isQuestion),
      isListicle: pct(counts.isListicle),
      isGuide: pct(counts.isGuide),
    },
    avgTitleLength: Math.round(titleLength / total),
  };
}

/**
 * Fetch and analyse live coverage for a seed keyword.
 * Google News RSS (Google News search) is the default source and needs no configuration.
 * If SEARX_URL points at a SearXNG instance with JSON output enabled, web results are
 * merged in for competitor/source and LSI analysis. Succeeds when at least one source has items.
 */
export async function getMarketIntel({ q, lang, country }) {
  const key = [lang, country, q.toLowerCase()].join('|');
  const cached = cache.get(key);
  if (cached) return { ...cached, cached: true };
  if (inflight.has(key)) return inflight.get(key);

  const task = (async () => {
    const [newsResult, webResult] = await Promise.allSettled([
      fetchNews(q, lang, country),
      fetchWeb(q, lang),
    ]);
    const news = newsResult.status === 'fulfilled' ? newsResult.value : [];
    const web = webResult.status === 'fulfilled' ? webResult.value : [];

    if (news.length === 0 && web.length === 0) {
      const error = new Error('Unable to fetch external data.');
      error.statusCode = 502;
      error.cause = newsResult.reason || webResult.reason;
      throw error;
    }

    const config = buildIntentConfig(lang);
    const ugcDomains = localeData.ugcDomains || [];
    const trend = analyzeTrend(news);

    // Top sources / competitors, using publisher domains rather than feed redirect links
    const domainCounts = new Map();
    for (const item of [...news, ...web]) {
      const host = hostOf(item);
      if (host && host !== 'google.com' && host !== 'news.google.com' && host !== 'bing.com') {
        domainCounts.set(host, (domainCounts.get(host) || 0) + 1);
      }
    }
    const competitors = Array.from(domainCounts.entries())
      .map(([domain, count]) => ({ domain, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    // Context (LSI) keywords: frequent words in headlines/snippets, excluding words from the seed
    const corpus = [];
    for (const item of news) if (item.title) corpus.push(item.title);
    for (const item of web) {
      if (item.title) corpus.push(item.title);
      if (item.description) corpus.push(item.description);
    }

    const seedTokens = q.toLowerCase().split(/\s+/).filter(Boolean);
    const lsiKeywords = extractTopics(corpus, config, { limit: 200 })
      .filter((entry) => !seedTokens.some((token) => entry.word.toLowerCase().includes(token)) && entry.word.length > 3)
      .slice(0, 15);

    const serpAnalysis = analyzeSerp([...web, ...news.slice(0, 10)], config, ugcDomains);

    const result = {
      query: q,
      trend,
      competitors,
      lsiKeywords,
      serpAnalysis,
      sources: { web: web.length, news: news.length },
      lastUpdated: Date.now(),
    };
    cache.set(key, result);
    return { ...result, cached: false };
  })();

  inflight.set(key, task);
  try {
    return await task;
  } finally {
    inflight.delete(key);
  }
}
