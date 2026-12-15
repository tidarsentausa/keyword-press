import test from 'node:test';
import assert from 'node:assert/strict';
import { getIntentProfile, getNgrams, getTopicCloud, getTreeGroups } from '../src/lib/analysis.js';
import { buildCsv, formatForClipboard } from '../src/lib/export.js';

const results = [
  { keyword: 'digital marketing jobs', intent: 'informational', source: 'seed', relevance: 1110 },
  { keyword: 'digital marketing course', intent: 'informational', source: 'modifier', modifier: 'digital marketing c', relevance: 900 },
  { keyword: 'digital marketing salary', intent: 'commercial', source: 'modifier', relevance: 800 },
  { keyword: 'marketing jobs near me', intent: 'mixed', source: 'question', relevance: 700 },
  { keyword: 'digital marketing jobs remote', intent: 'informational', source: 'modifier', relevance: 650 },
  { keyword: 'coffee shop', intent: 'mixed', source: 'seed', relevance: 400 },
];

test('getTopicCloud extracts frequent words and drops stop words', () => {
  const topics = getTopicCloud(results, 'en', 10);
  const words = topics.map((t) => t.word);
  assert.ok(words.includes('Marketing'));
  assert.ok(words.includes('Digital'));
  assert.ok(words.includes('Jobs'));
  assert.ok(!words.includes('Near')); // single occurrence -> filtered by minCount 2
});

test('getNgrams only returns phrases repeated more than twice', () => {
  const many = [
    ...results,
    { keyword: 'digital marketing jobs', intent: 'informational' },
    { keyword: 'digital marketing jobs', intent: 'informational' },
  ];
  const ngrams = getNgrams(many, 'en', 10);
  const top = ngrams.find((n) => n.phrase === 'digital marketing');
  assert.equal(top.count, 6); // jobs x3 + course + salary + jobs remote
  assert.equal(ngrams[0].phrase, 'digital marketing');
  assert.equal(ngrams.find((n) => n.phrase === 'marketing jobs').count, 5);
  assert.ok(ngrams.every((n) => n.count > 2));
  const base = getNgrams(results, 'en');
  assert.deepEqual(base, [
    { phrase: 'digital marketing', count: 4 },
    { phrase: 'marketing jobs', count: 3 },
  ]);
  // A phrase seen exactly twice is below the "> 2" threshold
  const twice = [{ keyword: 'alpha beta gamma' }, { keyword: 'delta beta gamma' }];
  assert.deepEqual(getNgrams(twice, 'en'), []);
});

test('getIntentProfile counts intents and sorts by frequency', () => {
  const profile = getIntentProfile(results);
  assert.deepEqual(profile, [
    { type: 'informational', count: 3 },
    { type: 'mixed', count: 2 },
    { type: 'commercial', count: 1 },
  ]);
});

test('getTreeGroups ignores seed words and assigns every keyword exactly once', () => {
  const groups = getTreeGroups(results, 'en', 'digital marketing');
  const keys = Object.keys(groups);
  assert.ok(!keys.includes('Digital') && !keys.includes('Marketing'));
  assert.deepEqual(groups.Jobs.map((r) => r.keyword), [
    'digital marketing jobs',
    'marketing jobs near me',
    'digital marketing jobs remote',
  ]);
  assert.ok(keys.includes('Others'));
  const total = Object.values(groups).reduce((sum, rows) => sum + rows.length, 0);
  assert.equal(total, results.length);
});

test('buildCsv creates a BOM-prefixed CSV with escaped cells and intent filtering', () => {
  const withQuote = [...results, { keyword: 'best "cheap" coffee', intent: 'commercial', source: 'seed', relevance: 500 }];
  const built = buildCsv(withQuote, 'Digital Marketing!', 'all');
  assert.ok(built.csv.startsWith('\uFEFFKeyword,Intent,Source,Relevance,Modifier,WordCount\n'));
  const lines = built.csv.trim().split('\n');
  assert.equal(lines.length, 1 + withQuote.length);
  assert.equal(lines[1], '"digital marketing jobs","informational","seed","1110","","3"');
  assert.ok(lines.some((line) => line.includes('"best ""cheap"" coffee"')));
  assert.equal(built.filename, `keyword-research_digital-marketing_all_${new Date().toISOString().slice(0, 10)}.csv`);

  const commercial = buildCsv(results, 'digital marketing', 'commercial');
  assert.equal(commercial.count, 1);
  assert.ok(commercial.csv.includes('"digital marketing salary"'));
  assert.ok(!commercial.csv.includes('digital marketing jobs'));
  assert.equal(commercial.filename.includes('_commercial_'), true);

  assert.equal(buildCsv(results, 'digital marketing', 'navigational'), null);
});

test('formatForClipboard supports broad, exact, phrase and hashtag formats', () => {
  const rows = [{ keyword: 'coffee shop' }, { keyword: 'best coffee maker' }];
  assert.equal(formatForClipboard(rows, 'broad'), 'coffee shop\nbest coffee maker');
  assert.equal(formatForClipboard(rows, 'exact'), '[coffee shop]\n[best coffee maker]');
  assert.equal(formatForClipboard(rows, 'phrase'), '"coffee shop"\n"best coffee maker"');
  assert.equal(formatForClipboard(rows, 'hashtags'), '#coffeeshop #bestcoffeemaker');
});
