import { TtlCache } from './cache.js';
import { localeData } from './locale.js';

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
// Wikimedia asks API clients to identify themselves with a descriptive User-Agent.
const WIKI_UA = 'KeywordPress/1.0 (self-hosted keyword research tool)';

const cache = new TtlCache({ ttlMs: 10 * 60 * 1000, maxEntries: 4000 });
const inflight = new Map();

const WIKI_LANG = {
  iw: 'he',
  'zh-CN': 'zh',
  'zh-TW': 'zh',
  no: 'no',
  tl: 'tl',
};

function wikiSubdomain(lang) {
  return WIKI_LANG[lang] || lang || 'en';
}

function buildUpstream(service, q, lang, country) {
  const query = encodeURIComponent(q);
  switch (service) {
    case 'youtube':
      return {
        url: `https://suggestqueries.google.com/complete/search?client=firefox&ds=yt&hl=${encodeURIComponent(lang)}&gl=${encodeURIComponent(country)}&q=${query}`,
        ua: BROWSER_UA,
      };
    case 'bing':
      return {
        url: `https://api.bing.com/osjson.aspx?query=${query}`,
        ua: BROWSER_UA,
      };
    case 'wikipedia':
      return {
        url: `https://${wikiSubdomain(lang)}.wikipedia.org/w/api.php?action=opensearch&format=json&search=${query}&origin=*&redirects=resolve&limit=10`,
        ua: WIKI_UA,
      };
    case 'google':
    default:
      return {
        url: `https://suggestqueries.google.com/complete/search?client=chrome&hl=${encodeURIComponent(lang)}&gl=${encodeURIComponent(country)}&q=${query}`,
        ua: BROWSER_UA,
      };
  }
}

function parseSuggestions(raw) {
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data) || data.length < 2 || !Array.isArray(data[1])) return [];
  const seen = new Set();
  const out = [];
  for (const item of data[1]) {
    if (typeof item !== 'string') continue;
    const value = item.trim();
    if (!value || seen.has(value)) continue;
    seen.add(value);
    out.push(value);
    if (out.length >= 25) break;
  }
  return out;
}

async function requestOnce(service, q, lang, country) {
  const { url, ua } = buildUpstream(service, q, lang, country);
  const response = await fetch(url, {
    headers: {
      'User-Agent': ua,
      Accept: '*/*',
      'Accept-Language': `${lang},en;q=0.8`,
    },
    redirect: 'follow',
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    const error = new Error(`Upstream responded with HTTP ${response.status}`);
    if (response.status === 429) {
      const retryAfterSeconds = Number(response.headers.get('retry-after'));
      const retryAfterMs = Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0 ? retryAfterSeconds * 1000 : 0;
      // Short cool-downs are worth one retry; long ones (e.g. Wikimedia's 20-50s windows) fail fast
      // so the client can show partial results and a clear "rate limited" notice instead of hanging.
      if (retryAfterMs > 0 && retryAfterMs <= 2000) {
        error.retryAfterMs = retryAfterMs;
      } else {
        error.code = 'rate_limited';
        error.statusCode = 429;
        error.retryAfterSeconds = Math.ceil(retryAfterMs / 1000) || 30;
      }
    }
    throw error;
  }
  const text = await response.text();
  return parseSuggestions(text);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Fetch autocomplete suggestions through the upstream engine, with caching and
 * in-flight de-duplication. Returns { query, service, lang, country, suggestions, cached }.
 */
export async function fetchSuggestions({ q, service, lang, country }) {
  const key = [service, lang, country, q.toLowerCase()].join('|');
  const cached = cache.get(key);
  if (cached) return { ...cached, cached: true };

  if (inflight.has(key)) return inflight.get(key);

  const task = (async () => {
    let lastError;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const suggestions = await requestOnce(service, q, lang, country);
        const result = { query: q, service, lang, country, suggestions };
        cache.set(key, result);
        return { ...result, cached: false };
      } catch (error) {
        lastError = error;
        if (error.code === 'rate_limited') break;
        // Short pause (or a short upstream Retry-After) before one retry.
        if (attempt === 0) await sleep(error.retryAfterMs ?? 150);
      }
    }
    if (lastError?.code === 'rate_limited') {
      const limited = new Error('The data source is rate-limiting requests right now.');
      limited.code = 'rate_limited';
      limited.statusCode = 429;
      limited.retryAfterSeconds = lastError.retryAfterSeconds;
      limited.cause = lastError;
      throw limited;
    }
    const wrapped = new Error('Suggestion service is temporarily unavailable.');
    wrapped.cause = lastError;
    wrapped.statusCode = 502;
    throw wrapped;
  })();

  inflight.set(key, task);
  try {
    return await task;
  } finally {
    inflight.delete(key);
  }
}

export function getSuggestCacheSize() {
  return cache.size;
}

export { localeData };
