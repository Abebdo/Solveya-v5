
export interface LogEntry {
  module: string;
  heuristic_score: number;
  ai_score: number;
  final_verdict: string;
  mode: 'safe_mode' | 'backend_mode';
  auth_method?: string;
  rate_limit_remaining?: number;
  request_cost_ms?: number;
  // ZTP Extensions
  fingerprint_id?: string;
  ztp_score?: number;
  hmac_status?: string;
  denial_reasons?: string[];
  details?: any;
}

export function logAnalysis(request: Request, entry: LogEntry) {
  const logData = {
    timestamp: new Date().toISOString(),
    ip: request.headers.get('CF-Connecting-IP') || 'unknown',
    userAgent: request.headers.get('User-Agent') || 'Unknown',
    ...entry
  };
  
  // In production: await env.LOG_ANALYTICS.writeDataPoint(logData);
  console.log(JSON.stringify(logData));
}
