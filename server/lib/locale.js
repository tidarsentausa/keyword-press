import fs from 'node:fs';

const data = JSON.parse(
  fs.readFileSync(new URL('../../shared/locale-data.json', import.meta.url), 'utf8')
);

export const localeData = data;
export const SERVICE_VALUES = data.services.map((service) => service.value);
export const LANGUAGE_VALUES = data.languages.map((language) => language.value);

const configCache = new Map();

/** Builds the full intent/topic config for a language, falling back to English. */
export function buildIntentConfig(lang) {
  const code = configCache.has(lang) ? lang : 'en';
  if (configCache.has(code)) return configCache.get(code);
  const raw = data.intentConfigs[code] || data.intentConfigs.en;
  const config = {
    stopWords: new Set(raw.stopWords),
    suffixes: raw.suffixes || [],
    intent: raw.intent || {},
    serp: raw.serp || { best: [], guide: [], question: [] },
  };
  configCache.set(code, config);
  return config;
}
