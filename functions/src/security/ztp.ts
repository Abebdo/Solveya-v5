
import { generateFingerprint } from './fingerprint';
import { verifyHMAC } from './hmac';
import { detectRegion } from '../utils/regions';
import { checkThrottling } from '../utils/rate_limit';

export interface ZTPDecision {
  allow: boolean;
  score: number;
  reason: string;
  fingerprint_id: string;
  risk_flags: string[];
}

export async function evaluateRequest(request: Request, env: any): Promise<ZTPDecision> {
  const fp = await generateFingerprint(request);
  const region = detectRegion(request);

  // Headers from Client
  const clientSign = request.headers.get('X-SOLVEYA-SIGN') || '';
  const clientTs = request.headers.get('X-SOLVEYA-TS') || '';
  const clientFpHeader = request.headers.get('X-SOLVEYA-FP') || '';

  const decision: ZTPDecision = {
    allow: true,
    score: 100,
    reason: "Trusted",
    fingerprint_id: fp,
    risk_flags: []
  };

  // 1. Integrity Check (HMAC)
  const secret = env.CLIENT_SECRET || "SOLVEYA_CLIENT_V1_PUBLIC";
  const isSignatureValid = await verifyHMAC(clientSign, clientTs, clientFpHeader, secret);
  if (!isSignatureValid) {
    decision.score -= 50;
    decision.risk_flags.push("INVALID_SIGNATURE");
    if (env.ZTP_STRICT_MODE !== 'false') {
        decision.allow = false;
        decision.reason = "Integrity Violation: Invalid Signature";
        return decision;
    }
  }

  // 2. Consistency Check
  // The fingerprint generated server-side must match what the client claims (if they are honest)
  // Mismatch implies spoofing or header manipulation
  if (clientFpHeader && clientFpHeader !== fp) {
      decision.score -= 30;
      decision.risk_flags.push("FINGERPRINT_MISMATCH");
  }

  // 3. Region Trust
  if (region.code === 'UNKNOWN') {
      decision.score -= 10;
      decision.risk_flags.push("UNKNOWN_REGION");
  }

  // 4. Rate Shaping (Behavioral)
  // We use the fingerprint as the throttle key here for ZTP
  const rateLimit = await checkThrottling(request, env, `ztp:${fp}`);
  if (!rateLimit.allowed) {
      decision.allow = false;
      decision.score = 0;
      decision.reason = "Rate Limit Exceeded (ZTP)";
      decision.risk_flags.push("HIGH_VELOCITY");
      return decision;
  }

  // 5. Final Threshold
  if (decision.score < 60) {
      decision.allow = false;
      decision.reason = "Trust Score Too Low";
  }

  return decision;
}
