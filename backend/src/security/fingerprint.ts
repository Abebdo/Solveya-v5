
export async function generateFingerprint(request: Request): Promise<string> {
  const ua = request.headers.get('User-Agent') || '';
  const lang = request.headers.get('Accept-Language') || '';
  const ip = request.headers.get('CF-Connecting-IP') || '127.0.0.1';
  const country = request.headers.get('CF-IPCountry') || 'XX';
  const asn = (request as any).cf?.asn || '0000';
  
  // Normalize UA (simplify versions to reduce churn)
  const normUA = ua.replace(/\/[\d\.]+/g, '');

  const rawFingerprint = `${normUA}|${lang}|${ip}|${country}|${asn}`;
  
  const enc = new TextEncoder();
  const hashBuffer = await crypto.subtle.digest('SHA-256', enc.encode(rawFingerprint));
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('').substring(0, 32);
}
