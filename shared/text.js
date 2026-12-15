/**
 * Pure text helpers shared by the browser app and the Node server.
 * No imports, so the same file runs in Node, Vite and (later) edge runtimes.
 *
 * A "locale config" looks like:
 *   { stopWords: Set<string>, suffixes: string[], intent: { transactional: [], ... }, serp: { best: [], guide: [], question: [] } }
 */

/** Lowercase, strip apostrophes and digits, turn punctuation into spaces. Keeps letters from every script. */
export function normalizeText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/['\u2019]/g, '')
    .replace(/[0-9]/g, '')
    .replace(/[^\p{L}\p{M}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Light plural/verb stemmer: strips a known suffix when at least 3 characters remain. */
export function stemWord(word, suffixes) {
  if (word.length < 4) return word;
  for (const suffix of suffixes || []) {
    if (word.endsWith(suffix)) {
      const stem = word.slice(0, -suffix.length);
      if (stem.length >= 3) return stem;
    }
  }
  return word;
}

/**
 * Extract frequent topic words from a list of texts.
 * Returns [{ word, count, percentage }] sorted by count (desc), only words seen >= minCount times.
 */
export function extractTopics(texts, config, { limit = Infinity, minCount = 2 } = {}) {
  const suffixes = config?.suffixes || [];
  const stopWords = config?.stopWords || new Set();
  const counts = new Map();
  const variants = new Map();

  for (const text of texts) {
    const tokens = normalizeText(text)
      .split(' ')
      .filter((token) => token.length > 2 && !stopWords.has(token));
    for (const token of tokens) {
      const stem = stemWord(token, suffixes);
      counts.set(stem, (counts.get(stem) || 0) + 1);
      if (!variants.has(stem)) variants.set(stem, new Map());
      const map = variants.get(stem);
      map.set(token, (map.get(token) || 0) + 1);
    }
  }

  const total = texts.length || 1;
  return Array.from(counts.entries())
    .map(([stem, count]) => {
      const map = variants.get(stem);
      let best = stem;
      let bestCount = -1;
      map.forEach((value, key) => {
        if (value > bestCount || (value === bestCount && key.length < best.length)) {
          best = key;
          bestCount = value;
        }
      });
      return {
        word: best.charAt(0).toUpperCase() + best.slice(1),
        count,
        percentage: Math.round((count / total) * 100),
      };
    })
    .filter((entry) => entry.count >= minCount)
    .sort((a, b) => b.count - a.count)
    .slice(0, limit === Infinity ? undefined : limit);
}

const INTENT_ORDER = ['transactional', 'commercial', 'informational', 'navigational'];

/** Classify a keyword into transactional / commercial / informational / navigational / mixed. */
export function classifyIntent(keyword, config) {
  const lower = String(keyword || '').toLowerCase();
  const intent = config?.intent || {};
  for (const type of INTENT_ORDER) {
    const terms = intent[type] || [];
    if (terms.some((term) => lower.includes(term))) return type;
  }
  return 'mixed';
}
