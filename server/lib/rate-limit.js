/** Simple fixed-window, per-key rate limiter held in memory. */
export class RateLimiter {
  constructor() {
    this.entries = new Map();
    this.lastSweep = Date.now();
  }

  check(key, limit, windowMs) {
    const now = Date.now();
    if (now - this.lastSweep > windowMs) this.sweep(now);

    let entry = this.entries.get(key);
    if (!entry || now >= entry.resetAt) {
      entry = { count: 0, resetAt: now + windowMs };
      this.entries.set(key, entry);
    }
    entry.count += 1;
    if (entry.count > limit) {
      return { allowed: false, retryAfter: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
    }
    return { allowed: true, remaining: limit - entry.count };
  }

  sweep(now) {
    for (const [key, entry] of this.entries) {
      if (now >= entry.resetAt) this.entries.delete(key);
    }
    this.lastSweep = now;
  }
}
