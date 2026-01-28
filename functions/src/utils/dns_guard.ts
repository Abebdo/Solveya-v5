
export interface DNSReputation {
  score: number; // 0-100 (100 = Trusted)
  flags: string[];
  isDisposable: boolean;
  isMaliciousTLD: boolean;
}

const MALICIOUS_TLDS = ['.zip', '.mov', '.kim', '.party', '.gq', '.work'];
const DISPOSABLE_DOMAINS = ['tempmail.com', '10minutemail.com', 'guerrillamail.com'];

export function analyzeDNS(domain: string): DNSReputation {
  const flags: string[] = [];
  let score = 80;

  // 1. TLD Check
  const tld = domain.substring(domain.lastIndexOf('.'));
  if (MALICIOUS_TLDS.includes(tld)) {
      score -= 40;
      flags.push(`High-Risk TLD (${tld})`);
      return { score, flags, isDisposable: false, isMaliciousTLD: true };
  }

  // 2. Disposable Email Provider Check
  if (DISPOSABLE_DOMAINS.some(d => domain.includes(d))) {
      score -= 70;
      flags.push("Disposable Mail Provider");
      return { score, flags, isDisposable: true, isMaliciousTLD: false };
  }

  // 3. Entropy / DGA Check (Domain Generation Algorithm)
  // e.g. a3f92a01z.com
  const stem = domain.split('.')[0];
  if (stem.length > 15 && /[0-9]/.test(stem)) {
      const entropy = stem.split('').reduce((acc, c) => acc + (/[a-z]/.test(c) ? 0 : 1), 0);
      if (entropy / stem.length > 0.5) {
          score -= 30;
          flags.push("High Entropy (Possible DGA)");
      }
  }

  // 4. MX Record Anomalies (Simulation)
  // Real check requires DNS lookup. Assuming logic handled in `analyze-company`
  
  return {
      score: Math.max(0, score),
      flags,
      isDisposable: false,
      isMaliciousTLD: false
  };
}
