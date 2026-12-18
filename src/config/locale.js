import data from '../../shared/locale-data.json' with { type: 'json' };

const byLabel = (a, b) => a.label.localeCompare(b.label, 'en', { sensitivity: 'base' });

export const SERVICES = data.services;
export const LANGUAGES = [...data.languages].sort(byLabel);
export const PREPOSITIONS = data.prepositions;

// Regions read alphabetically with Global / Default pinned first. Entries sharing a value
// (the source list repeats "us" as both Global / Default and United States) collapse to one option.
const seenRegionValues = new Set();
const uniqueRegions = data.regions.filter((region) => {
  if (seenRegionValues.has(region.value)) return false;
  seenRegionValues.add(region.value);
  return true;
});
const globalRegion = uniqueRegions.find((region) => region.label === 'Global / Default');
export const REGIONS = [
  ...(globalRegion ? [globalRegion] : []),
  ...uniqueRegions.filter((region) => region !== globalRegion).sort(byLabel),
];

export function getAlphabet(lang) {
  const alphabet = data.alphabet[lang];
  return Array.isArray(alphabet) && alphabet.length > 0 ? alphabet : data.alphabet.en;
}

export function getQuestionWords(lang) {
  const words = data.questionWords[lang];
  return Array.isArray(words) && words.length > 0 ? words : data.questionWords.en;
}

export function getComparisonTerms(lang) {
  const terms = data.comparisonTerms[lang];
  return Array.isArray(terms) && terms.length > 0 ? terms : data.comparisonTerms.default;
}

const configCache = new Map();

/** Full intent / stop-word / suffix / SERP pattern config for a language (defaults to English). */
export function buildIntentConfig(lang) {
  const code = data.intentConfigs[lang] ? lang : 'en';
  if (configCache.has(code)) return configCache.get(code);
  const raw = data.intentConfigs[code];
  const config = {
    stopWords: new Set(raw.stopWords || []),
    suffixes: raw.suffixes || [],
    intent: raw.intent || {},
    serp: raw.serp || { best: [], guide: [], question: [] },
  };
  configCache.set(code, config);
  return config;
}
