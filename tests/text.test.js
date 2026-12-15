import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyIntent, extractTopics, normalizeText, stemWord } from '../shared/text.js';

const config = {
  stopWords: new Set(['the', 'and', 'for', 'with']),
  suffixes: ['ing', 'ies', 'es', 's', 'ed', 'ly'],
  intent: {
    transactional: ['buy', 'price'],
    commercial: ['best', 'review'],
    informational: ['how', 'what', 'guide'],
    navigational: ['login', 'official'],
  },
};

test('normalizeText lowercases, strips punctuation/digits and keeps unicode letters', () => {
  assert.equal(normalizeText("Best Coffee Maker's 2026!"), 'best coffee makers');
  assert.equal(normalizeText('  Crème   brûlée -- recipe  '), 'crème brûlée recipe');
  assert.equal(normalizeText('كيف تكتب مقال'), 'كيف تكتب مقال');
});

test('stemWord strips known suffixes only when 3+ characters remain', () => {
  assert.equal(stemWord('marketing', config.suffixes), 'market');
  assert.equal(stemWord('makers', config.suffixes), 'maker');
  assert.equal(stemWord('cities', config.suffixes), 'cit');
  assert.equal(stemWord('is', config.suffixes), 'is');
  assert.equal(stemWord('ring', config.suffixes), 'ring'); // stem "r" is too short
});

test('extractTopics counts, stems, filters stop words, and sorts by frequency', () => {
  const texts = [
    'best coffee maker',
    'best coffee makers for home',
    'coffee maker review and price',
    'the coffee shop',
  ];
  const topics = extractTopics(texts, config, { limit: 10 });
  assert.deepEqual(
    topics.map((t) => [t.word, t.count]),
    [
      ['Coffee', 4],
      ['Maker', 3],
      ['Best', 2],
    ]
  );
  assert.equal(topics[0].percentage, 100);
  // "for" and "and" are stop words; single occurrences are filtered by default minCount=2
  assert.ok(!topics.some((t) => ['For', 'And', 'The'].includes(t.word)));
});

test('extractTopics respects limit and minCount', () => {
  const texts = ['alpha beta gamma', 'alpha beta', 'alpha'];
  assert.deepEqual(
    extractTopics(texts, { stopWords: new Set(), suffixes: [] }, { limit: 1 }).map((t) => t.word),
    ['Alpha']
  );
  assert.deepEqual(extractTopics(texts, { stopWords: new Set(), suffixes: [] }, { minCount: 4 }), []);
});

test('classifyIntent checks intents in priority order', () => {
  assert.equal(classifyIntent('buy best coffee maker', config), 'transactional');
  assert.equal(classifyIntent('best coffee maker review', config), 'commercial');
  assert.equal(classifyIntent('how to clean coffee maker', config), 'informational');
  assert.equal(classifyIntent('coffee maker official site login', config), 'navigational');
  assert.equal(classifyIntent('coffee maker', config), 'mixed');
});
