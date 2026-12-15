import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_KEYWORDS,
  buildModifierQueries,
  generateKeywords,
  scoreRelevance,
  sleep,
} from '../src/lib/engine.js';

const baseConfig = {
  seed: 'coffee',
  service: 'google',
  language: 'en',
  country: 'us',
  mode: 'keywords',
  scanType: 'suffix',
};

test('buildModifierQueries expands wildcard, suffix, prefix, questions and comparison queries', () => {
  const wildcard = buildModifierQueries('best * for dogs', { ...baseConfig, seed: 'best * for dogs' });
  assert.equal(wildcard.length, 36);
  assert.equal(wildcard[0], 'best a for dogs');
  assert.ok(wildcard.includes('best 9 for dogs'));

  const suffix = buildModifierQueries('coffee', baseConfig);
  assert.equal(suffix.length, 36);
  assert.ok(suffix.includes('coffee a') && suffix.includes('coffee 0'));

  const prefix = buildModifierQueries('coffee', { ...baseConfig, scanType: 'prefix' });
  assert.ok(prefix.includes('a coffee') && !prefix.includes('coffee a'));

  const both = buildModifierQueries('coffee', { ...baseConfig, scanType: 'both' });
  assert.equal(both.length, 72);
  assert.ok(both.includes('coffee a') && both.includes('a coffee'));

  const questions = buildModifierQueries('coffee', { ...baseConfig, mode: 'questions' });
  assert.ok(questions.includes('how coffee') && questions.includes('coffee for'));
  assert.equal(questions.length, 13 + 7);

  const comparison = buildModifierQueries('coffee', { ...baseConfig, mode: 'comparison' });
  assert.ok(comparison.includes('coffee vs') && comparison.includes('coffee alternative'));

  // Unknown language falls back to English modifiers
  const fallback = buildModifierQueries('café', { ...baseConfig, seed: 'café', language: 'xx' });
  assert.equal(fallback.length, 36);
});

test('scoreRelevance rewards early ranks, seed coverage, exact matches and concise keywords', () => {
  const exact = scoreRelevance({ keyword: 'digital marketing', seed: 'digital marketing', source: 'seed', position: 0, listLength: 10 });
  const later = scoreRelevance({ keyword: 'digital marketing', seed: 'digital marketing', source: 'seed', position: 8, listLength: 10 });
  const unrelated = scoreRelevance({ keyword: 'seo tools', seed: 'digital marketing', source: 'modifier', position: 0, listLength: 10 });
  const longTail = scoreRelevance({ keyword: 'digital marketing jobs for beginners in london', seed: 'digital marketing', source: 'modifier', position: 0, listLength: 10 });

  assert.ok(exact > later, 'earlier autocomplete rank scores higher');
  assert.ok(exact > longTail, 'concise keyword scores higher than long tail');
  assert.ok(later > unrelated, 'seed coverage beats missing seed words');
  assert.equal(exact, 1300); // rank 350 + seed coverage 450 + seed source 200 + 2 words 150 + exact 150
  assert.equal(scoreRelevance({ keyword: 'anything', seed: 'best * for dogs', source: 'modifier', position: 0, listLength: 10 }) >= 0, true);
  for (const value of [exact, later, unrelated, longTail]) {
    assert.ok(value >= 0 && value <= 1400, `score ${value} within 0..1400`);
  }
});

test('generateKeywords mines seed + modifiers, dedupes, classifies intent and scores results', async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  const responses = {
    coffee: ['coffee shop', 'coffee maker price'],
    'coffee vs': ['coffee vs tea', 'coffee vs tea'],
    'coffee versus': ['coffee versus tea'],
    'coffee or': ['coffee or tea'],
  };
  globalThis.fetch = async (input) => {
    const url = new URL(input, 'http://localhost');
    const q = url.searchParams.get('q');
    calls.push(q);
    return { ok: true, status: 200, json: async () => ({ suggestions: responses[q] || [] }) };
  };

  try {
    const updates = [];
    const outcome = await generateKeywords(
      { ...baseConfig, mode: 'comparison' },
      { recursive: false, onProgress: (update) => updates.push(update) }
    );

    assert.equal(outcome.aborted, false);
    assert.equal(outcome.limitReached, false);
    assert.equal(outcome.requests, 1 + 7); // seed + 7 English comparison terms
    assert.equal(calls[0], 'coffee');

    const byKeyword = Object.fromEntries(outcome.results.map((row) => [row.keyword, row]));
    assert.deepEqual(Object.keys(byKeyword).sort(), ['coffee maker price', 'coffee or tea', 'coffee shop', 'coffee versus tea', 'coffee vs tea']);
    assert.equal(byKeyword['coffee shop'].source, 'seed');
    assert.equal(byKeyword['coffee maker price'].intent, 'transactional');
    assert.equal(byKeyword['coffee vs tea'].source, 'comparison');
    assert.equal(byKeyword['coffee vs tea'].modifier, 'coffee vs');
    assert.ok(byKeyword['coffee shop'].relevance > byKeyword['coffee vs tea'].relevance);
    assert.ok(updates.length >= 2);
    assert.ok(updates.at(-1).results.length === 5);
    assert.equal(MAX_KEYWORDS, 10000);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('generateKeywords surfaces rate-limit errors when every request is throttled', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: false,
    status: 429,
    json: async () => ({ error: 'rate limited', code: 'rate_limited', suggestions: [] }),
  });
  try {
    await assert.rejects(
      generateKeywords({ ...baseConfig, mode: 'comparison' }, { recursive: false }),
      (error) => error.code === 'RATE_LIMITED' && /rate-limiting/.test(error.message)
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('generateKeywords stops cleanly when aborted and keeps partial results', async () => {
  const originalFetch = globalThis.fetch;
  let counter = 0;
  globalThis.fetch = async (input) => {
    const q = new URL(input, 'http://localhost').searchParams.get('q');
    counter += 1;
    // Every query returns fresh suggestions, so recursive mode queues endlessly without the abort.
    return { ok: true, status: 200, json: async () => ({ suggestions: [`${q} idea ${counter}`, `${q} guide ${counter + 1}`] }) };
  };
  const controller = new AbortController();
  setTimeout(() => controller.abort(), 420);
  try {
    const outcome = await generateKeywords(
      { ...baseConfig, mode: 'comparison' },
      { recursive: true, signal: controller.signal }
    );
    assert.equal(outcome.aborted, true);
    assert.ok(outcome.results.length > 0);
    assert.ok(outcome.results.length < 200, 'abort prevented runaway recursion');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('sleep rejects with AbortError when the signal is already aborted', async () => {
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(sleep(10, controller.signal), (error) => error.name === 'AbortError');
});
