import { env } from '../config/env.js';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

class MemoryCache {
  private readonly store = new Map<string, CacheEntry<unknown>>();
  private readonly inflight = new Map<string, Promise<unknown>>();

  private isEnabled(): boolean {
    return env.NODE_ENV !== 'test';
  }

  get<T>(key: string): T | undefined {
    if (!this.isEnabled()) return undefined;
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }
    return entry.value as T;
  }

  set<T>(key: string, value: T, ttlMs: number): void {
    if (!this.isEnabled()) return;
    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
    });
  }

  async getOrSet<T>(key: string, ttlMs: number, loader: () => Promise<T>): Promise<T> {
    if (!this.isEnabled()) {
      return loader();
    }

    const cached = this.get<T>(key);
    if (cached !== undefined) {
      return cached;
    }

    // Coalesce concurrent requests for the same key into one DB round-trip
    const pending = this.inflight.get(key) as Promise<T> | undefined;
    if (pending) {
      return pending;
    }

    const loadPromise = loader()
      .then((result) => {
        this.set(key, result, ttlMs);
        return result;
      })
      .finally(() => {
        this.inflight.delete(key);
      });

    this.inflight.set(key, loadPromise);
    return loadPromise;
  }

  invalidatePrefix(prefix: string): void {
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
      }
    }
    for (const key of this.inflight.keys()) {
      if (key.startsWith(prefix)) {
        this.inflight.delete(key);
      }
    }
  }

  clear(): void {
    this.store.clear();
    this.inflight.clear();
  }
}

export const serverCache = new MemoryCache();

function getNextBillingPeriod(period: string): string | null {
  if (!/^\d{4}-\d{2}$/.test(period)) return null;
  const [yStr, mStr] = period.split('-');
  let year = parseInt(yStr, 10);
  let month = parseInt(mStr, 10) + 1;
  if (month > 12) {
    month = 1;
    year += 1;
  }
  return `${year}-${String(month).padStart(2, '0')}`;
}

/**
 * Invalidate all RAM-cached analytics, public overviews, and meal calendars
 * affected by a mutation in the specified billing period (and the following month's MoM diff).
 */
export function invalidateLedgerPeriodCaches(period?: string): void {
  if (!period) {
    serverCache.clear();
    return;
  }
  serverCache.invalidatePrefix(`analytics:${period}`);
  serverCache.invalidatePrefix(`public:overview:${period}`);
  serverCache.invalidatePrefix(`public:dashboard:${period}`);
  serverCache.invalidatePrefix(`calendar:${period}`);

  // Clear next month's analytics/overview caches because they compute MoM comparison against this period
  const nextPeriod = getNextBillingPeriod(period);
  if (nextPeriod) {
    serverCache.invalidatePrefix(`analytics:${nextPeriod}`);
    serverCache.invalidatePrefix(`public:overview:${nextPeriod}`);
    serverCache.invalidatePrefix(`public:dashboard:${nextPeriod}`);
  }
}
