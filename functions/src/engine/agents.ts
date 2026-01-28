
export interface AgentDecision {
  agentName: string;
  role: string;
  verdict: "safe" | "suspicious" | "threat";
  confidence: number;
  insight: string;
  action: string;
  recommendation: string; // Added validation field
  metadata: any;
  timestamp: number;
}

export interface AgentContext {
  input: string;
  iocs: any;
  heuristics: any;
  aiRisk: number;
  geo: any;
}

abstract class BaseAgent {
  name: string;
  role: string;
  color: string;

  constructor(name: string, role: string, color: string) {
    this.name = name;
    this.role = role;
    this.color = color;
  }

  abstract evaluate(ctx: AgentContext): AgentDecision;
}

class SentinelPrime extends BaseAgent {
  constructor() { super("Sentinel Prime", "Core Logic Enforcement", "Cyan/Indigo"); }
  evaluate(ctx: AgentContext): AgentDecision {
    // Logic: Deterministic Rules
    const risk = ctx.aiRisk;
    let verdict: AgentDecision['verdict'] = "safe";
    let action = "Authorize";
    let recommendation = "Standard monitoring.";
    
    // Strict rules
    if (ctx.iocs && (ctx.iocs.hashes.length > 0 || ctx.iocs.ips.length > 0)) { 
        verdict = "threat"; 
        action = "Hard Block"; 
        recommendation = "Immediate firewall rule insertion.";
    } else if (risk > 85) { 
        verdict = "threat"; 
        action = "Deny"; 
        recommendation = "Revoke session tokens.";
    } else if (risk > 50) { 
        verdict = "suspicious"; 
        action = "Challenge"; 
        recommendation = "Enforce CAPTCHA/MFA.";
    }

    return {
      agentName: this.name,
      role: this.role,
      verdict,
      confidence: 0.95,
      insight: verdict === 'threat' ? "Static indicators confirm malicious intent." : "No policy violations detected.",
      action,
      recommendation,
      metadata: { protocol: "Zero-Trust", rule_id: Math.floor(Math.random() * 1000) },
      timestamp: Date.now()
    };
  }
}

class SpecterCoil extends BaseAgent {
  constructor() { super("Specter Coil", "Pattern Anomaly Detection", "Magenta/Violet"); }
  evaluate(ctx: AgentContext): AgentDecision {
    // Logic: Entropy & Pattern Matching
    const entropy = parseFloat(ctx.heuristics.entropy || "0");
    const isAnomaly = entropy > 7.0 || (ctx.heuristics.anomalies && ctx.heuristics.anomalies.length > 0);
    const chainLength = ctx.heuristics.chain_length || 0;
    
    let verdict: AgentDecision['verdict'] = "safe";
    let recommendation = "Pattern matches baseline.";

    if (isAnomaly) {
        verdict = "suspicious";
        recommendation = "Isolate for heuristic analysis.";
    }
    if (chainLength > 3) {
        verdict = "suspicious";
        recommendation = "Investigate redirect chain.";
    }

    return {
      agentName: this.name,
      role: this.role,
      verdict,
      confidence: isAnomaly ? 0.82 : 0.65,
      insight: isAnomaly ? `High entropy signature (${entropy.toFixed(2)}) detected.` : "Data structure coherent.",
      action: isAnomaly ? "Tag & Trace" : "Passthrough",
      recommendation,
      metadata: { entropy_delta: 0.04, pattern_depth: "L3" },
      timestamp: Date.now()
    };
  }
}

class AbyssOracle extends BaseAgent {
  constructor() { super("Abyss Oracle", "Deep Context Intelligence", "Teal/Cyan"); }
  evaluate(ctx: AgentContext): AgentDecision {
    // Logic: Geo & Historical
    const highRiskGeo = ctx.geo.risk_level === "HIGH";
    const knownCampaign = ctx.heuristics.campaignId && ctx.heuristics.campaignId !== "Unattributed";

    let verdict: AgentDecision['verdict'] = "safe";
    let recommendation = "Origin reputation clean.";

    if (highRiskGeo) {
        verdict = "suspicious";
        recommendation = "Geo-fence restriction advised.";
    }
    if (knownCampaign) {
        verdict = "threat";
        recommendation = `Correlate with ${ctx.heuristics.campaignId} playbook.`;
    }

    return {
      agentName: this.name,
      role: this.role,
      verdict,
      confidence: knownCampaign ? 0.98 : 0.75,
      insight: knownCampaign ? `Campaign Match: ${ctx.heuristics.campaignId}` : `Origin: ${ctx.geo.country}`,
      action: highRiskGeo ? "Geo-Fence Lock" : "Update Ledger",
      recommendation,
      metadata: { history_nodes: 14000, attribution: ctx.geo.country },
      timestamp: Date.now()
    };
  }
}

class LumenStrider extends BaseAgent {
  constructor() { super("Lumen Strider", "Kinetic Network Response", "Cyan/White"); }
  evaluate(ctx: AgentContext): AgentDecision {
    // Logic: Velocity & Freshness
    const isFast = (ctx.heuristics.dns_age_days !== undefined && ctx.heuristics.dns_age_days < 1);
    
    let verdict: AgentDecision['verdict'] = "safe";
    let recommendation = "Latency within tolerances.";

    if (isFast) {
        verdict = "suspicious";
        recommendation = "Throttle request velocity.";
    }

    return {
      agentName: this.name,
      role: this.role,
      verdict,
      confidence: 0.88,
      insight: isFast ? "Zero-day registration velocity." : "Traffic latency nominal.",
      action: isFast ? "Throttle" : "Idle",
      recommendation,
      metadata: { latency: "4ms", velocity_index: isFast ? 99 : 12 },
      timestamp: Date.now()
    };
  }
}

export const agents = {
  sentinel: new SentinelPrime(),
  specter: new SpecterCoil(),
  oracle: new AbyssOracle(),
  lumen: new LumenStrider()
};

export function orchestrateDefense(ctx: AgentContext) {
  const results = Object.values(agents).map(a => a.evaluate(ctx));
  
  // Consensus Mechanism
  const threats = results.filter(r => r.verdict === 'threat').length;
  const suspicious = results.filter(r => r.verdict === 'suspicious').length;
  
  let finalVerdict = "safe";
  let consensusAction = "Monitor";

  if (threats > 0) {
      finalVerdict = "danger";
      consensusAction = "Active Block";
  } else if (suspicious >= 2) {
      finalVerdict = "warning";
      consensusAction = "Step-Up Auth";
  } else if (suspicious === 1) {
      finalVerdict = "safe"; // Allow but watch
      consensusAction = "Log & Watch";
  }

  return {
    consensus: {
        verdict: finalVerdict,
        action: consensusAction,
        threat_count: threats,
        suspicious_count: suspicious
    },
    agent_decisions: results
  };
}
