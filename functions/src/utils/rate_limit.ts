
export interface RateLimitResult {
  allowed: boolean;
  safeMode: boolean; // If rate limited, trigger safe mode instead of blocking?
  remaining: number;
  retryAfter?: number;
}

// In-memory fallback (Note: Per-isolate, not distributed without KV)
const memoryStore = new Map<string, { count: number, start: number }>();

export async function checkThrottling(request: Request, env: any, module: string): Promise<RateLimitResult> {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const key = `limit:${module}:${ip}`;
  const now = Date.now();
  const WINDOW_MS = 60 * 1000; // 1 minute
  const LIMIT = 20; // 20 requests per minute per module

  let current: { count: number, start: number } | null = null;

  // Try KV (Distributed)
  if (env.RATE_LIMIT_KV) {
    const stored = await env.RATE_LIMIT_KV.get(key);
    if (stored) current = JSON.parse(stored);
  } else {
    // Memory Fallback
    current = memoryStore.get(key) || null;
  }

  if (!current || (now - current.start > WINDOW_MS)) {
    current = { count: 1, start: now };
  } else {
    current.count++;
  }

  // Save State
  if (env.RATE_LIMIT_KV) {
    await env.RATE_LIMIT_KV.put(key, JSON.stringify(current), { expirationTtl: 60 });
  } else {
    memoryStore.set(key, current);
  }

  // Logic
  if (current.count > LIMIT) {
    // BURST CONTROL: If count > LIMIT * 2, Hard Block. Else, Safe Mode.
    if (current.count > LIMIT * 2) {
      return { allowed: false, safeMode: false, remaining: 0, retryAfter: 60 };
    }
    return { allowed: true, safeMode: true, remaining: 0 };
  }

  return { allowed: true, safeMode: false, remaining: LIMIT - current.count };
}
