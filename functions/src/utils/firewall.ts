
export interface FirewallResult {
  allowed: boolean;
  blockType?: 'threat_list' | 'tor' | 'attack_sig' | 'geo';
  challenge?: boolean;
}

export function checkFirewall(request: Request, env: any): FirewallResult {
  const ip = request.headers.get('CF-Connecting-IP') || '127.0.0.1';
  const country = request.headers.get('CF-IPCountry');
  const ua = request.headers.get('User-Agent') || '';

  // 1. Threat List Check (Simulated)
  // In prod, use: if (request.cf.threatScore > 50) ...
  const threatHeader = request.headers.get('CF-Threat-Score');
  if (threatHeader && parseInt(threatHeader) > 50) {
      return { allowed: false, blockType: 'threat_list' };
  }

  // 2. Tor Node Detection
  const isTor = request.headers.get('CF-Worker') === 'tor-exit'; // Mock header check
  if (isTor) {
      return { allowed: false, blockType: 'tor' };
  }

  // 3. Known Attack Signatures (SQLi/XSS in Headers)
  const allHeadersArr: string[] = [];
  request.headers.forEach((v, k) => allHeadersArr.push(k + ' ' + v));
  const allHeaders = allHeadersArr.join(' ');

  if (allHeaders.match(/(union\s+select|eval\(|javascript:|<script)/i)) {
      return { allowed: false, blockType: 'attack_sig' };
  }

  // 4. JS Challenge Condition
  // If traffic is from high-risk country but not explicitly blocked
  if (['XX', 'T1'].includes(country || '')) {
      return { allowed: true, challenge: true };
  }

  return { allowed: true };
}
