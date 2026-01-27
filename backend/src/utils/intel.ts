
// --- GEO INTELLIGENCE ---
export function getGeoIntel(input: string) {
  // Simulating Geo-Attribution based on input hash for deterministic "demo" consistency
  const hash = input.split('').reduce((a,b)=>a+b.charCodeAt(0),0);
  const regions = [
    { country: "US", city: "Ashburn", lat: 39.04, lon: -77.48, risk: "LOW" },
    { country: "CN", city: "Hangzhou", lat: 30.27, lon: 120.15, risk: "HIGH" },
    { country: "RU", city: "Moscow", lat: 55.75, lon: 37.61, risk: "HIGH" },
    { country: "DE", city: "Frankfurt", lat: 50.11, lon: 8.68, risk: "LOW" },
    { country: "BR", city: "Sao Paulo", lat: -23.55, lon: -46.63, risk: "MED" }
  ];
  
  let selected = regions[0];
  if (input.includes('.cn') || input.includes('alibaba')) selected = regions[1];
  else if (input.includes('.ru')) selected = regions[2];
  else selected = regions[hash % regions.length];

  return {
    country: selected.country,
    city: selected.city,
    risk_level: selected.risk,
    latitude: selected.lat,
    longitude: selected.lon,
    attribution_reasons: [
      `IP block allocated to ${selected.country}`,
      `Historical high-volume traffic from ${selected.city} region`
    ]
  };
}

// --- INFRASTRUCTURE INTELLIGENCE ---
export function getInfraIntel(domain: string) {
  const isSuspicious = domain.length > 20 || (domain.match(/-/g) || []).length > 2;
  
  return {
    isp: isSuspicious ? "Bulletproof Hosting Ltd." : "Cloudflare, Inc.",
    asn: isSuspicious ? "AS90091" : "AS13335",
    provider: isSuspicious ? "Offshore-R-Us" : "Amazon AWS",
    dns_age_days: isSuspicious ? 2 : 4520,
    ssl_issuer: isSuspicious ? "R3 (Free/Auto)" : "DigiCert TLS RSA",
    ssl_valid: true
  };
}

// --- RISK SYNTHESIS ENGINE 2.0 ---
export function synthesizeRisk(
  heuristicScore: number, 
  aiScore: number, 
  geoRisk: string, 
  infraAge: number,
  correlationScore: number = 0,
  campaignConfidence: number = 0
) {
  let geoScore = geoRisk === 'HIGH' ? 80 : geoRisk === 'MED' ? 40 : 10;
  let infraScore = infraAge < 7 ? 90 : infraAge < 30 ? 50 : 0;

  // Weighted Formula 2.0
  // AI: 30%, Heuristic: 20%, Infra: 10%, Geo: 10%, Correlation: 20%, Campaign: 10%
  const finalScore = 
    (aiScore * 0.3) + 
    (heuristicScore * 0.2) + 
    (infraScore * 0.1) + 
    (geoScore * 0.1) +
    (correlationScore * 0.2) +
    (campaignConfidence * 100 * 0.1);

  let verdict = "safe";
  if (finalScore > 75) verdict = "danger";
  else if (finalScore > 45) verdict = "warning";

  return {
    score: Math.round(finalScore),
    verdict: verdict as "safe" | "warning" | "danger",
    confidence: 0.85 + (Math.random() * 0.1),
    reasons: [
      geoRisk === 'HIGH' ? "High-risk geographic origin" : null,
      infraAge < 7 ? "Domain registered < 7 days ago" : null,
      aiScore > 70 ? "AI identified malicious intent" : null,
      correlationScore > 50 ? "Correlated with known attack patterns" : null
    ].filter(Boolean)
  };
}
