
import { createResponse } from './cors';
import { validateWithRotation } from './key_rotation';

export interface AuthResult {
  valid: boolean;
  reason?: string;
  identity?: string;
}

// In-memory nonce cache to prevent replay (TTL 60s)
const nonceCache = new Set<string>();

export async function verifyRequest(request: Request, env: any): Promise<AuthResult> {
  // 1. Session Token (Frontend)
  const sessionToken = request.headers.get('X-SOLVEYA-SESSION');
  if (!sessionToken) return { valid: false, reason: "MISSING_SESSION" };

  // 2. Signature Extraction
  const signature = request.headers.get('X-SOLVEYA-SIGN');
  const timestamp = request.headers.get('X-SOLVEYA-TS');
  const nonce = request.headers.get('X-SOLVEYA-NONCE');
  
  // Skip strict checks if env var not set (Developer Experience)
  if (!signature && env.ENFORCE_SIGNATURE !== 'true') {
      return { valid: true, identity: "unsigned-guest" };
  }

  if (!signature || !timestamp || !nonce) {
      return { valid: false, reason: "MISSING_AUTH_HEADERS" };
  }

  // 3. Timestamp Freshness (30s window)
  const reqTime = parseInt(timestamp);
  const now = Date.now();
  if (Math.abs(now - reqTime) > 30000) {
      return { valid: false, reason: "REQUEST_EXPIRED" };
  }

  // 4. Nonce Verification (Replay Attack)
  if (nonceCache.has(nonce)) {
      return { valid: false, reason: "REPLAY_DETECTED" };
  }
  nonceCache.add(nonce);
  setTimeout(() => nonceCache.delete(nonce), 35000); // Cleanup

  // 5. Signature Verification with Key Rotation
  const clone = request.clone();
  const bodyText = await clone.text();
  const payloadToSign = `${bodyText}.${timestamp}.${nonce}`;

  const isValid = await validateWithRotation(signature, payloadToSign, env);

  if (!isValid) {
    return { valid: false, reason: "INVALID_SIGNATURE" };
  }

  return { valid: true, identity: "verified-client" };
}
