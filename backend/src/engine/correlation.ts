
export interface CorrelationData {
  score: number;
  confidence: number;
  linked_vectors: string[];
  shared_indicators: string[];
  attack_theme: string;
  kill_chain_stage: string;
}

export interface MitreData {
  tactics: string[];
  techniques: string[];
  ids: string[];
}

export interface CampaignData {
  id: string;
  confidence: number;
  reused_infrastructure: string[];
  reused_phrases: string[];
}

export function correlateThreats(
  input: string, 
  type: 'message' | 'url' | 'file' | 'entity',
  extractedIOCs: any
): { correlation: CorrelationData, mitre: MitreData, campaign: CampaignData } {
  
  // 1. Kill Chain Mapping
  let stage = "Reconnaissance";
  if (type === 'message') stage = "Delivery"; // Phishing email
  if (type === 'url') stage = "Delivery"; // Malicious link
  if (type === 'file') stage = "Exploitation"; // Payload
  if (input.includes('cmd') || input.includes('exec')) stage = "Execution";
  if (input.includes('http') && input.includes('c2')) stage = "Command and Control";

  // 2. Attack Theme Detection (Heuristic Clustering)
  let theme = "Generic Opportunistic";
  if (input.match(/bank|account|verify|urgent/i)) theme = "Financial Phishing";
  if (input.match(/password|credential|login/i)) theme = "Credential Harvesting";
  if (input.match(/invoice|order|shipping/i)) theme = "Business Email Compromise";
  if (input.match(/crypto|wallet|airdrop/i)) theme = "Crypto Drainer";

  // 3. Campaign Fingerprinting (Deterministic Hash Sim)
  const fingerprints = ["Lazarus-A", "CozyBear-C", "Emotet-Resurgence", "Unknown-Actor"];
  const hash = input.length % fingerprints.length;
  const campaignId = extractedIOCs.domains.length > 0 ? fingerprints[hash] : "Unattributed";

  // 4. MITRE Mapping
  const mitre: MitreData = { tactics: [], techniques: [], ids: [] };
  if (type === 'message' || type === 'url') {
    mitre.tactics.push("Initial Access");
    mitre.techniques.push("Phishing");
    mitre.ids.push("T1566");
  }
  if (type === 'file') {
    mitre.tactics.push("Execution");
    mitre.techniques.push("User Execution");
    mitre.ids.push("T1204");
  }
  if (extractedIOCs.domains.length > 0) {
    mitre.tactics.push("Resource Development");
    mitre.techniques.push("Acquire Infrastructure");
    mitre.ids.push("T1583");
  }

  // 5. Correlation Score Calculation
  let score = 0;
  let confidence = 0.5;
  const vectorCount = extractedIOCs.domains.length + extractedIOCs.ips.length + extractedIOCs.hashes.length;
  
  if (vectorCount > 0) score += 20;
  if (theme !== "Generic Opportunistic") { score += 30; confidence += 0.2; }
  if (campaignId !== "Unattributed") { score += 40; confidence += 0.2; }

  return {
    correlation: {
      score: Math.min(score, 100),
      confidence: Math.min(confidence, 0.99),
      linked_vectors: vectorCount > 0 ? ["Passive DNS", "Reverse Whois"] : [],
      shared_indicators: extractedIOCs.domains.slice(0, 3),
      attack_theme: theme,
      kill_chain_stage: stage
    },
    mitre,
    campaign: {
      id: campaignId,
      confidence: confidence - 0.1,
      reused_infrastructure: extractedIOCs.asn.length > 0 ? ["Similar ASN usage"] : [],
      reused_phrases: []
    }
  };
}
