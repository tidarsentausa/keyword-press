import { extractTopics, normalizeText } from '../../shared/text.js';
import { buildIntentConfig } from '../config/locale.js';

/** Top topic words across a result list (used for the Topic Cloud). */
export function getTopicCloud(results, language, limit = 20) {
  const config = buildIntentConfig(language);
  return extractTopics(
    results.map((result) => result.keyword),
    config,
    { limit, minCount: 2 }
  );
}

/** Frequent bigrams + trigrams across a result list. */
export function getNgrams(results, language, limit = 12) {
  const config = buildIntentConfig(language);
  const counts = new Map();

  for (const result of results) {
    const tokens = normalizeText(result.keyword)
      .split(' ')
      .filter((token) => token.length > 1 && !config.stopWords.has(token));
    for (let i = 0; i < tokens.length - 1; i += 1) {
      const bigram = `${tokens[i]} ${tokens[i + 1]}`;
      counts.set(bigram, (counts.get(bigram) || 0) + 1);
      if (i < tokens.length - 2) {
        const trigram = `${tokens[i]} ${tokens[i + 1]} ${tokens[i + 2]}`;
        counts.set(trigram, (counts.get(trigram) || 0) + 1);
      }
    }
  }

  return Array.from(counts.entries())
    .filter(([, count]) => count > 2)
    .map(([phrase, count]) => ({ phrase, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

/** Counts of every intent label, sorted by frequency (desc). */
export function getIntentProfile(results) {
  const counts = { informational: 0, commercial: 0, transactional: 0, navigational: 0, mixed: 0 };
  for (const result of results) {
    if (result.intent && counts[result.intent] !== undefined) counts[result.intent] += 1;
    else counts.mixed += 1;
  }
  return Object.entries(counts)
    .map(([type, count]) => ({ type, count }))
    .filter((entry) => entry.count > 0)
    .sort((a, b) => b.count - a.count);
}

/**
 * Groups filtered results under the leading topic words; unmatched keywords go to "Others".
 * Words from the seed itself are ignored, otherwise every keyword would fall into the seed's
 * own topic (e.g. all "digital marketing ..." keywords under "Marketing").
 */
export function getTreeGroups(results, language, seed = '') {
  const config = buildIntentConfig(language);
  const seedTokens = normalizeText(seed)
    .split(' ')
    .filter((token) => token.length >= 3);
  const topics = extractTopics(
    results.map((result) => result.keyword),
    config,
    { limit: 80, minCount: 2 }
  )
    .filter((topic) => {
      const word = topic.word.toLowerCase();
      return !seedTokens.some((token) => word.includes(token));
    })
    .slice(0, 20);

  const groups = {};
  const assigned = new Set();

  for (const topic of topics) {
    const needle = topic.word.toLowerCase();
    const matches = [];
    for (const result of results) {
      if (!assigned.has(result.keyword) && result.keyword.toLowerCase().includes(needle)) {
        matches.push(result);
        assigned.add(result.keyword);
      }
    }
    if (matches.length > 0) groups[topic.word] = matches;
  }

  const others = results.filter((result) => !assigned.has(result.keyword));
  if (others.length > 0) groups.Others = others;
  return groups;
}
