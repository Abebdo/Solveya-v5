
import { orchestrateDefense } from './agents';

export interface DefenseData {
  action: "isolate" | "block" | "warn_user" | "verify" | "monitor_only";
  confidence: number;
  reason: string;
  recommended_steps: string[];
  auto_mode_allowed: boolean;
  agents?: any[]; // Phase 12 Add
}

export function generateDefensePlan(
  verdict: string,
  riskScore: number,
  correlation: any,
  campaign: any,
  iocs: any,
  heuristics: any
): DefenseData {
  
  // --- PHASE 12: MULTI-AGENT ORCHESTRATION ---
  // Create context for agents
  const agentContext = {
      input: "simulated_input_hash", // In real flow pass actual input
      iocs,
      heuristics: {
          ...heuristics,
          campaignId: campaign.id
      },
      aiRisk: riskScore,
      geo: iocs.geo?.[0] || { risk_level: "LOW", country: "Unknown" }
  };

  const orchestration = orchestrateDefense(agentContext);
  const agentDecisions = orchestration.agent_decisions;

  // 1. BEHAVIOR SIGNATURES (Legacy + Hybrid)
  const isHighEntropy = heuristics.entropy && parseFloat(heuristics.entropy) > 7.2;
  const isNewDomain = heuristics.dns_age_days !== undefined && heuristics.dns_age_days < 3;
  const hasCriticalIOCs = iocs.hashes.length > 0 || iocs.ips.length > 0;
  
  // 2. CONFLICT RESOLUTION (Auto-Correction via Agents)
  // If Sentinel Prime (Core Defense) says Threat, we override almost anything.
  const sentinelVerdict = agentDecisions.find(a => a.agentName === "Sentinel Prime")?.verdict;
  
  let finalRisk = riskScore;
  let overrideReason = "";
  
  if (sentinelVerdict === 'threat') {
      finalRisk = 95;
      overrideReason = "Sentinel Prime Directive: Mandatory Block.";
  } else if (riskScore < 50 && (isHighEntropy || isNewDomain)) {
    finalRisk = 75;
    overrideReason = "Heuristic override: High entropy or new infrastructure detected.";
  }

  // 3. ACTION DETERMINATION
  let action: DefenseData['action'] = "monitor_only";
  let steps: string[] = ["Continue standard logging"];
  let auto = true;

  if (finalRisk > 85) {
    action = "block";
    steps = [
      "Immediate IP/Domain block at firewall",
      "Revoke active sessions associated with entity",
      "Submit IOCs to global blacklist"
    ];
  } else if (finalRisk > 65 || hasCriticalIOCs) {
    action = "isolate";
    steps = [
      "Sandbox execution environment",
      "Disable network access for process",
      "Capture memory dump for forensics"
    ];
  } else if (finalRisk > 45 || isNewDomain) {
    action = "warn_user";
    steps = [
      "Display interstitial warning page",
      "Require MFA for access",
      "Log user interaction"
    ];
    auto = false; 
  } else if (heuristics.anomalies && heuristics.anomalies.length > 0) {
    action = "verify";
    steps = ["Deep scan requested", "Check cross-references"];
  }

  // 4. REASONING GENERATION
  const reason = overrideReason || 
                 (orchestration.consensus.threat_count > 0 ? `Multi-Agent Consensus: Threat Detected.` : 
                 (hasCriticalIOCs ? "Critical IOC artifacts identified." : 
                 `Risk score ${finalRisk.toFixed(0)} exceeds threshold.`));

  return {
    action,
    confidence: Math.min(0.99, (finalRisk / 100) + (campaign.confidence > 0.6 ? 0.2 : 0)),
    reason,
    recommended_steps: steps,
    auto_mode_allowed: auto,
    agents: agentDecisions // Pass agent data to frontend
  };
}
