import { classifyIntent } from '../../shared/text.js';
import {
  buildIntentConfig,
  getAlphabet,
  getComparisonTerms,
  getQuestionWords,
  PREPOSITIONS,
} from '../config/locale.js';

export const MAX_KEYWORDS = 10000;

const BATCH_SIZE = 5;

function abortError() {
  const error = new Error('Aborted');
  error.name = 'AbortError';
  return error;
}

/** setTimeout that rejects with AbortError when the signal fires. */
export function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortError());
    const onAbort = () => {
      clearTimeout(timer);
      reject(abortError());
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/** Calls our own /api/suggest proxy and returns the raw suggestion strings in display order. */
export async function fetchSuggestions(query, config, signal) {
  const params = new URLSearchParams({
    q: query,
    service: config.service,
    lang: config.language,
    country: config.country,
  });
  const response = await fetch(`/api/suggest?${params.toString()}`, {
    signal,
    headers: { Accept: 'application/json' },
  });
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  if (!response.ok || !data || !Array.isArray(data.suggestions)) {
    const error = new Error(data?.error || `Suggestion request failed (${response.status})`);
    error.code = data?.code;
    error.rateLimited = response.status === 429 || data?.code === 'rate_limited';
    throw error;
  }
  return data.suggestions;
}

/**
 * Expands one seed/query into the modifier queries that get sent to autocomplete:
 *  - wildcard: every "*" is replaced with each character of the language alphabet
 *  - comparison: "<seed> vs", "<seed> or", ...
 *  - questions: "who <seed>", "what <seed>", ..., plus "<seed> for", "<seed> with", ...
 *  - standard: "<seed> a".."<seed> z" suffixes and/or "a <seed>".. prefixes
 */
export function buildModifierQueries(seed, config) {
  const { language, mode, scanType } = config;
  if (seed.includes('*')) {
    return getAlphabet(language).map((character) => seed.replace(/\*/g, character));
  }
  if (mode === 'comparison') {
    return getComparisonTerms(language).map((term) => `${seed} ${term}`);
  }
  if (mode === 'questions') {
    return [
      ...getQuestionWords(language).map((word) => `${word} ${seed}`),
      ...PREPOSITIONS.map((preposition) => `${seed} ${preposition}`),
    ];
  }
  const alphabet = getAlphabet(language);
  const queries = [];
  if (scanType === 'suffix' || scanType === 'both') {
    queries.push(...alphabet.map((character) => `${seed} ${character}`));
  }
  if (scanType === 'prefix' || scanType === 'both') {
    queries.push(...alphabet.map((character) => `${character} ${seed}`));
  }
  return queries;
}

function tokenize(text) {
  const normalized = String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '');
  return normalized.match(/[\p{L}\p{N}]+/gu) || [];
}

/**
 * Heuristic relevance score on a 0-1400 scale (the UI draws a bar at score / 1400).
 * Components: autocomplete rank, seed coverage, source weight, conciseness, exact-seed bonus.
 */
export function scoreRelevance({ keyword, seed, source, position, listLength }) {
  const keywordTokens = tokenize(keyword);
  const keywordSet = new Set(keywordTokens);
  const seedTokens = tokenize(String(seed || '').replace(/\*/g, ' '));
  let score = 0;

  const rank = Math.min(Math.max(position, 0), 9);
  const total = Math.max(listLength, rank + 1, 10);
  score += Math.round((1 - rank / total) * 350);

  if (seedTokens.length > 0) {
    const present = seedTokens.filter((token) => keywordSet.has(token)).length;
    score += Math.round((present / seedTokens.length) * 450);
  }

  const sourceBonus = { seed: 200, comparison: 120, modifier: 100, question: 80 };
  score += sourceBonus[source] ?? 80;

  const words = keywordTokens.length;
  score += words <= 2 ? 150 : words === 3 ? 110 : words === 4 ? 70 : words === 5 ? 40 : 10;

  if (seedTokens.length > 0 && seedTokens.join(' ') === keywordTokens.join(' ')) score += 150;

  return Math.max(0, Math.min(1400, Math.round(score)));
}

/**
 * Breadth-first keyword miner.
 * For every seed in the queue it asks autocomplete for the exact seed and then for every
 * modifier query (batched, gently paced). In recursive mode every suggestion becomes a new seed.
 *
 * Yields progress via onProgress({ completed, results, pending }) and stops cleanly when
 * `signal` is aborted. Resolves with { results, aborted, limitReached, requests }.
 */
export async function generateKeywords(config, { recursive = false, signal, onProgress } = {}) {
  const intentConfig = buildIntentConfig(config.language);
  const results = new Map();
  const fetchedQueries = new Set();
  const queue = [config.seed];
  const queuedSeeds = new Set([config.seed]);
  let attempts = 0;
  let failures = 0;
  let rateLimited = 0;
  let aborted = false;

  const snapshot = () => Array.from(results.values());
  const emit = () =>
    onProgress?.({ completed: fetchedQueries.size, results: snapshot(), pending: queue.length });

  const addSuggestions = (query, suggestionList, { source, modifier }) => {
    for (let position = 0; position < suggestionList.length; position += 1) {
      if (results.size >= MAX_KEYWORDS) return;
      const keyword = suggestionList[position];
      if (results.has(keyword)) continue;
      results.set(keyword, {
        keyword,
        source,
        modifier: modifier || undefined,
        intent: classifyIntent(keyword, intentConfig),
        relevance: scoreRelevance({
          keyword,
          seed: config.seed,
          source,
          position,
          listLength: suggestionList.length,
        }),
      });
      if (
        recursive &&
        keyword !== query &&
        results.size < MAX_KEYWORDS &&
        !queuedSeeds.has(keyword)
      ) {
        queuedSeeds.add(keyword);
        queue.push(keyword);
      }
    }
  };

  while (queue.length > 0 && !signal?.aborted && results.size < MAX_KEYWORDS) {
    const current = queue.shift();
    if (fetchedQueries.has(current)) continue;
    fetchedQueries.add(current);

    // 1) Exact seed / queued keyword query
    try {
      const suggestions = await fetchSuggestions(current, config, signal);
      attempts += 1;
      addSuggestions(current, suggestions, { source: 'seed', modifier: '' });
    } catch (error) {
      if (error?.name === 'AbortError' || signal?.aborted) {
        aborted = true;
        break;
      }
      attempts += 1;
      failures += 1;
      if (error?.rateLimited) rateLimited += 1;
    }
    emit();

    if (signal?.aborted) {
      aborted = true;
      break;
    }
    try {
      await sleep(80, signal);
    } catch {
      aborted = true;
      break;
    }

    // 2) Modifier queries. Google/YouTube/Bing tolerate small concurrent batches; Wikipedia's
    // public API rate-limits bursts hard, so it is queried one request at a time.
    const modifierQueries = buildModifierQueries(current, config);
    const source =
      config.mode === 'questions' ? 'question' : config.mode === 'comparison' ? 'comparison' : 'modifier';
    const isWikipedia = config.service === 'wikipedia';
    const batchSize = isWikipedia ? 1 : BATCH_SIZE;
    const pacingBase = isWikipedia ? 190 : 170;
    const pacingJitter = isWikipedia ? 80 : 120;

    for (let offset = 0; offset < modifierQueries.length; offset += batchSize) {
      if (signal?.aborted || results.size >= MAX_KEYWORDS) break;
      const batch = modifierQueries
        .slice(offset, offset + batchSize)
        .filter((query) => !fetchedQueries.has(query));
      if (batch.length === 0) continue;
      batch.forEach((query) => fetchedQueries.add(query));

      const settled = await Promise.all(
        batch.map(async (query) => {
          try {
            await sleep(pacingBase + Math.random() * pacingJitter, signal);
            const suggestions = await fetchSuggestions(query, config, signal);
            return { query, suggestions, ok: true };
          } catch (error) {
            if (error?.name === 'AbortError') return { query, aborted: true };
            return { query, suggestions: [], ok: false, rateLimited: Boolean(error?.rateLimited) };
          }
        })
      );

      if (signal?.aborted || settled.some((item) => item.aborted)) {
        aborted = true;
        break;
      }

      for (const item of settled) {
        attempts += 1;
        if (item.ok) {
          addSuggestions(item.query, item.suggestions, { source, modifier: item.query });
        } else {
          failures += 1;
          if (item.rateLimited) rateLimited += 1;
        }
      }

      // Every request so far failed -> either rate limiting or a network / upstream outage.
      if (attempts >= 6 && failures === attempts && results.size === 0) {
        const allLimited = rateLimited >= attempts;
        const error = new Error(
          allLimited
            ? 'The data source is rate-limiting requests right now. Please wait a moment and try again, or choose another data source.'
            : 'Could not reach the suggestion service. Please try again in a moment.'
        );
        error.code = allLimited ? 'RATE_LIMITED' : 'UPSTREAM_FAILED';
        throw error;
      }

      emit();
    }

    if (!recursive && !signal?.aborted) break;
  }

  emit();
  return {
    results: snapshot(),
    aborted: aborted || Boolean(signal?.aborted),
    limitReached: results.size >= MAX_KEYWORDS,
    rateLimited: rateLimited > 0,
    requests: attempts,
  };
}
