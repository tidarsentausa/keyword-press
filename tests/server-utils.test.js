import test from 'node:test';
import assert from 'node:assert/strict';
import { TtlCache } from '../server/lib/cache.js';
import { RateLimiter } from '../server/lib/rate-limit.js';

test('TtlCache returns values, expires them, and evicts the oldest entry', async () => {
  const cache = new TtlCache({ ttlMs: 30, maxEntries: 2 });
  cache.set('a', 1);
  cache.set('b', 2);
  assert.equal(cache.get('a'), 1);
  cache.set('c', 3); // refreshes "a" on get, so "b" is the oldest and gets evicted
  assert.equal(cache.get('b'), undefined);
  assert.equal(cache.get('a'), 1);
  assert.equal(cache.get('c'), 3);

  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(cache.get('a'), undefined);
  assert.equal(cache.get('c'), undefined);
  assert.equal(cache.size, 0);
});

test('RateLimiter allows requests up to the limit and reports retryAfter, then resets', async () => {
  const limiter = new RateLimiter();
  for (let i = 0; i < 3; i += 1) {
    assert.equal(limiter.check('ip1', 3, 40).allowed, true);
  }
  const blocked = limiter.check('ip1', 3, 40);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfter >= 1);

  // Other keys are independent
  assert.equal(limiter.check('ip2', 3, 40).allowed, true);

  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.equal(limiter.check('ip1', 3, 40).allowed, true);
});
