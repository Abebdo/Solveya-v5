

export type RegionCode = 'US-E' | 'US-W' | 'EU' | 'ASIA' | 'ME' | 'UNKNOWN';

export interface RegionInfo {
  code: RegionCode;
  colo: string;
  latency: string;
}

export function detectRegion(request: Request): RegionInfo {
  const colo = ((request as any).cf?.colo as string) || 'LOC';
  let code: RegionCode = 'UNKNOWN';
  
  const mapping: Record<string, RegionCode> = {
      'IAD': 'US-E', 'EWR': 'US-E', 'ATL': 'US-E', 'ORD': 'US-E',
      'LAX': 'US-W', 'SFO': 'US-W', 'SEA': 'US-W', 'PDX': 'US-W',
      'LHR': 'EU', 'FRA': 'EU', 'AMS': 'EU', 'CDG': 'EU',
      'SIN': 'ASIA', 'NRT': 'ASIA', 'HKG': 'ASIA', 'ICN': 'ASIA',
      'DXB': 'ME', 'TLV': 'ME'
  };

  code = mapping[colo] || 'US-E'; // Default to US-E for fallback

  return { code, colo, latency: '12ms' };
}