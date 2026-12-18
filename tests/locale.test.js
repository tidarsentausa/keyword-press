import test from 'node:test';
import assert from 'node:assert/strict';
import { LANGUAGES, REGIONS } from '../src/config/locale.js';

const compare = (a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' });

test('language and region dropdown options are sorted alphabetically', () => {
  const languageLabels = LANGUAGES.map((language) => language.label);
  assert.deepEqual(languageLabels, [...languageLabels].sort(compare));
  assert.equal(new Set(languageLabels).size, languageLabels.length);
  assert.ok(LANGUAGES.some((language) => language.value === 'en'));

  assert.equal(REGIONS[0].label, 'Global / Default');
  const regionLabels = REGIONS.slice(1).map((region) => region.label);
  assert.deepEqual(regionLabels, [...regionLabels].sort(compare));
  assert.equal(new Set(REGIONS.map((region) => region.value)).size, REGIONS.length);
  assert.ok(REGIONS.some((region) => region.value === 'id'));
});
