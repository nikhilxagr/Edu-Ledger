import { QueryClient } from '@tanstack/react-query';

const CACHE_PREFIX = 'expensehub:cache:';
const DEFAULT_MAX_PERSISTED_AGE_MS = 30 * 60 * 1000; // 30 minutes

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes: instant RAM hit across tab switches
      gcTime: 30 * 60 * 1000, // Keep cached responses warm in RAM for 30 minutes
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

export const queryKeys = {
  publicOverview: (period: string, isAdmin: boolean) =>
    ['public-overview', isAdmin ? 'admin' : 'public', period] as const,
  mealCalendar: (month: string, isAdmin: boolean) =>
    ['meal-calendar', isAdmin ? 'admin' : 'public', month] as const,
  adminMeals: (month: string) => ['admin-meals', month] as const,
  adminAnalytics: (period: string) => ['admin-analytics', period] as const,
  todayMeals: (today: string) => ['today-meals', today] as const,
};

interface PersistedSnapshot<T> {
  data: T;
  updatedAt: number;
}

export function cacheStorageKey(scope: 'public' | 'admin', name: string, period: string): string {
  return `${CACHE_PREFIX}${scope}:${name}:${period}`;
}

export function readCachedSnapshot<T>(
  key: string,
  maxAgeMs: number = DEFAULT_MAX_PERSISTED_AGE_MS
): PersistedSnapshot<T> | undefined {
  try {
    if (typeof window === 'undefined') return undefined;
    const raw = window.localStorage.getItem(key);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as PersistedSnapshot<T>;
    if (!parsed || typeof parsed.updatedAt !== 'number' || parsed.data === undefined) {
      return undefined;
    }
    if (Date.now() - parsed.updatedAt > maxAgeMs) {
      window.localStorage.removeItem(key);
      return undefined;
    }
    return parsed;
  } catch {
    return undefined;
  }
}

export function writeCachedSnapshot<T>(key: string, data: T): void {
  try {
    if (typeof window === 'undefined') return;
    const payload: PersistedSnapshot<T> = { data, updatedAt: Date.now() };
    window.localStorage.setItem(key, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}

function clearPersistedSnapshots(scopeFilter?: 'admin' | 'public'): void {
  try {
    if (typeof window === 'undefined') return;
    const prefixToRemove = scopeFilter ? `${CACHE_PREFIX}${scopeFilter}:` : CACHE_PREFIX;
    const toRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(prefixToRemove)) {
        toRemove.push(k);
      }
    }
    toRemove.forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // Ignore storage errors
  }
}

export function invalidateAllLedgerQueries(): Promise<void[]> {
  clearPersistedSnapshots();
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ['public-overview'] }),
    queryClient.invalidateQueries({ queryKey: ['meal-calendar'] }),
    queryClient.invalidateQueries({ queryKey: ['admin-meals'] }),
    queryClient.invalidateQueries({ queryKey: ['admin-analytics'] }),
    queryClient.invalidateQueries({ queryKey: ['today-meals'] }),
  ]);
}

export function clearAllClientCaches(scopeFilter?: 'admin' | 'public'): void {
  queryClient.clear();
  clearPersistedSnapshots(scopeFilter);
}
