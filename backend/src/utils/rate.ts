
export interface RateLimitConfig {
  limit: number;
  window: number; // seconds
}

// In-memory fallback if KV is not bound (per-isolate, not distributed)
const memoryStore = new Map<string, { count: number, start: number }>();

export async function checkRateLimit(request: Request, env: any, type: 'public' | 'admin' = 'public'): Promise<{ limited: boolean; retryAfter?: number; remaining: number }> {
  const ip = request.headers.get('CF-Connecting-IP') || '127.0.0.1';
  const token = request.headers.get('Authorization') || '';
  
  // Higher limits for admin/token users
  const config: RateLimitConfig = type === 'admin' 
    ? { limit: 1000, window: 60 }  // 1000 req/min for admins
    : { limit: 20, window: 60 };   // 20 req/min for public IPs

  const key = `rate:${type}:${token ? 'token-' + token.slice(-4) : ip}`;
  const now = Date.now();
  
  let current: { count: number, start: number } | null = null;

  // Try KV first
  if (env.RATE_LIMIT_KV) {
    const stored = await env.RATE_LIMIT_KV.get(key);
    if (stored) current = JSON.parse(stored);
  } else {
    current = memoryStore.get(key) || null;
  }

  if (!current || (now - current.start > config.window * 1000)) {
    // Reset window
    current = { count: 1, start: now };
  } else {
    current.count++;
  }

  // Save state
  if (env.RATE_LIMIT_KV) {
    await env.RATE_LIMIT_KV.put(key, JSON.stringify(current), { expirationTtl: config.window });
  } else {
    memoryStore.set(key, current);
  }

  const limited = current.count > config.limit;
  const remaining = Math.max(0, config.limit - current.count);
  const retryAfter = limited ? Math.ceil((config.window * 1000 - (now - current.start)) / 1000) : 0;

  return { limited, retryAfter, remaining };
}
