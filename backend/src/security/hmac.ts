
const KEY_TTL = 20000; // 20 Seconds validity window
const CLIENT_SECRET = "SOLVEYA_CLIENT_V1_PUBLIC"; // In prod, verify against rotated secrets

async function importKey(secret: string) {
  const enc = new TextEncoder();
  return crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify', 'sign']
  );
}

export async function verifyHMAC(signature: string, timestamp: string, fingerprint: string): Promise<boolean> {
  if (!signature || !timestamp || !fingerprint) return false;

  const now = Date.now();
  const ts = parseInt(timestamp);

  // 1. Time Window Check (Replay Protection)
  if (Math.abs(now - ts) > KEY_TTL) {
    return false;
  }

  // 2. Signature Validation
  // Payload structure must match frontend: `${fingerprint}.${timestamp}`
  const payload = `${fingerprint}.${timestamp}`;
  const key = await importKey(CLIENT_SECRET);
  
  const sigBuf = new Uint8Array(signature.match(/[\da-f]{2}/gi)?.map(h => parseInt(h, 16)) || []);
  const dataBuf = new TextEncoder().encode(payload);

  return await crypto.subtle.verify('HMAC', key, sigBuf, dataBuf);
}
