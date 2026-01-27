export interface ThreatIntel {
  geo: { country: string; risk_level: string; city?: string };
  infrastructure: { provider?: string; dns_age_days?: number; entropy?: string; ssl_valid?: boolean };
  behavior: { chain_length?: number; anomalies?: string[]; redirects?: any[]; };
  cluster: { id: string; confidence: number; intent?: string; };
  correlation?: { score: number; linked_vectors: string[]; };
  ioc?: { domains: string[]; ips: string[]; hashes: string[]; };
  mitre?: { tactics: string[]; };
  campaign?: { id: string; confidence: number; };
  defense?: { action: string; confidence: number; reason: string; recommended_steps: string[]; };
}

export interface NormalizedResponse {
  success: boolean;
  isSafeMode: boolean;
  metadata: any;
  threat_intel: ThreatIntel;
  final: { score: number; verdict: "safe" | "warning" | "danger"; };
}
