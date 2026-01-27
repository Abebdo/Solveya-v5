
import { createResponse } from './cors';

export interface ZeroTrustSession {
  authorized: boolean;
  email?: string;
  identityProvider?: string;
  country?: string;
  reason?: string;
}

// Mock JWT decoding for demonstration (in prod, verify signature with public certs)
function decodeJwt(token: string) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const payload = JSON.parse(atob(parts[1]));
    return payload;
  } catch (e) {
    return null;
  }
}

export async function validateZeroTrust(request: Request, env: any): Promise<ZeroTrustSession> {
  // 1. Check for CF-Access-JWT-Assertion header
  const token = request.headers.get('CF-Access-JWT-Assertion');
  
  // In dev/preview, we might allow bypass if configured, or require a mock header
  if (!token) {
    if (env.ZERO_TRUST_ENFORCE === 'false') {
        return { authorized: true, email: 'dev@solveya.local', identityProvider: 'bypass' };
    }
    return { authorized: false, reason: "MISSING_JWT" };
  }

  // 2. Decode and Validate
  const claims = decodeJwt(token);
  if (!claims) {
    return { authorized: false, reason: "INVALID_JWT_FORMAT" };
  }

  // 3. Expiry Check
  const now = Math.floor(Date.now() / 1000);
  if (claims.exp && claims.exp < now) {
    return { authorized: false, reason: "SESSION_EXPIRED" };
  }

  // 4. Policy Check (Mock)
  // Ensure user is allowed for this app
  const email = claims.email || 'unknown';
  if (env.RESTRICTED_DOMAIN && !email.endsWith(env.RESTRICTED_DOMAIN)) {
      return { authorized: false, reason: "DOMAIN_RESTRICTED" };
  }

  return {
    authorized: true,
    email: email,
    identityProvider: claims.idp?.type || 'unknown',
    country: claims.country || 'unknown'
  };
}
