
export interface CacheEntry<T> {
  value: T;
  expiry: number;
}

// In-memory fallback
const memoryCache = new Map<string, CacheEntry<any>>();

export async function getCacheKey(payload: any): Promise<string> {
  const str = JSON.stringify(payload);
  const buffer = new TextEncoder().encode(str);
  const hashBuffer = await crypto.subtle.digest('SHA-1', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function getFromCache<T>(key: string, env?: any): Promise<T | null> {
  // 1. Try KV
  if (env && env.SOLVEYA_KV) {
      const val = await env.SOLVEYA_KV.get(key, 'json');
      if (val) return val as T;
  }

  // 2. Fallback to Memory
  const entry = memoryCache.get(key);
  if (!entry) return null;

  if (Date.now() > entry.expiry) {
    memoryCache.delete(key);
    return null;
  }
  
  return entry.value;
}

export async function setInCache<T>(key: string, value: T, ttlSeconds: number, env?: any) {
  // 1. Try KV
  if (env && env.SOLVEYA_KV) {
      // Background promise
      env.SOLVEYA_KV.put(key, JSON.stringify(value), { expirationTtl: ttlSeconds }).catch(console.error);
      return;
  }

  // 2. Fallback to Memory
  // Simple LRU-like trim
  if (memoryCache.size >= 100) {
    const firstKey = memoryCache.keys().next().value;
    if (firstKey) memoryCache.delete(firstKey);
  }
  
  memoryCache.set(key, {
    value,
    expiry: Date.now() + (ttlSeconds * 1000)
  });
}
