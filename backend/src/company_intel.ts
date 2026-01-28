
import { createResponse } from './utils/cors';
import { queryAI } from './utils/ai';
import { synthesizeRisk, getGeoIntel, getInfraIntel } from './utils/intel';
import { extractIOCs } from './engine/ioc';
import { correlateThreats } from './engine/correlation';
import { generateDefensePlan } from './engine/defense';
import { logAnalysis } from './utils/log';
import { normalizeEntity, SecurityError } from './utils/sanitize';
import { verifyRequest } from './utils/auth';
import { checkThrottling } from './utils/rate_limit';
import { getCacheKey, getFromCache, setInCache } from './utils/cache';
import { SharedIntelligence } from './engine/shared_state';
import { selectOptimalRegion } from './utils/load_balance';
import { DDC } from './engine/ddc';
import { dnsLookup, rdapLookup } from './utils/net';

export async function handleCompanyIntel(request: Request, env: any) {
  const start = Date.now();
  const routing = selectOptimalRegion(request);

  const auth = await verifyRequest(request, env);
  if (!auth.valid) return createResponse({ error: auth.reason }, 401);

  const limit = await checkThrottling(request, env, 'company');
  if (!limit.allowed) return createResponse({ error: "Rate limit exceeded" }, 429);

  try {
    const { domain, name } = await request.json() as { domain: string, name: string };
    if (!domain && !name) return createResponse({ error: "Input required" }, 400);

    const target = normalizeEntity(domain || name);

    const cacheKey = await getCacheKey({ type: 'company', target });
    const cachedResult = getFromCache<any>(cacheKey);
    if (cachedResult) {
      SharedIntelligence.incrementSavedCalls();
      return createResponse({ ...cachedResult, cached: true });
    }

    const iocs = extractIOCs(target);
    const geo = getGeoIntel(target);
    const infra = getInfraIntel(target);

    // Real Data Lookups (Migrated)
    const targetDomain = domain || (name && name.includes('.') ? name : '');
    let spf = "Unknown";
    let dmarc = "Unknown";

    if (targetDomain) {
      const [rdap, txtRecords] = await Promise.all([
        rdapLookup(targetDomain),
        dnsLookup(targetDomain, 'TXT')
      ]);

      if (rdap) {
        const data = rdap as any;
        const createdDate = data?.events?.find((e: any) => e.eventAction === 'registration')?.eventDate;
        if (createdDate) {
            infra.dns_age_days = Math.floor((new Date().getTime() - new Date(createdDate).getTime()) / (1000 * 60 * 60 * 24));
        }
        const registrar = data?.entities?.[0]?.vcardArray?.[1]?.find((x: any) => x[0] === 'fn')?.[3];
        if (registrar) infra.provider = registrar;
      }

      // SPF
      const txtData = txtRecords.map((r: any) => r.data).join(' ');
      spf = txtData.includes('v=spf1') ? "Pass" : "Missing";

      // DMARC
      try {
        const dmarcRecords = await dnsLookup(`_dmarc.${targetDomain}`, 'TXT');
        const dmarcData = dmarcRecords.map((r: any) => r.data).join(' ');
        dmarc = dmarcData.includes('v=DMARC1') ? "Pass" : "Missing";
      } catch {}
    }

    let heuristicScore = 0;
    if(infra.dns_age_days < 90) heuristicScore += 40; // High Risk threshold from functions
    if(spf === "Missing") heuristicScore += 20;
    if(dmarc === "Missing") heuristicScore += 20;

    let aiData = { ai_risk: 20, legitimacy: "unverified", explanation: "Pending analysis" };
    
    if (!limit.safeMode) {
        const systemPrompt = `
      Analyze this company entity for legitimacy, specifically for content creators/influencers.
      Name: ${name}
      Domain: ${targetDomain}
      Domain Age Days: ${infra.dns_age_days}
      SPF/DMARC: ${spf}/${dmarc}

      1. Determine Trust Score (0-100).
      2. Identify "Fake Sponsor" flags.

      Return JSON:
      {
        "ai_risk": number (0-100) (High risk = 100),
        "legitimacy": "string" (e.g. "Verified", "Suspicious"),
        "explanation": string
      }
    `;
        try {
            const aiRes = await queryAI(target, systemPrompt, { apiKey: env.OPENAI_API_KEY, provider: env.AI_PROVIDER });
            if(aiRes.ai_risk !== undefined) aiData = { ...aiData, ...aiRes };
        } catch(e) {}
    }

    const { correlation, mitre, campaign } = correlateThreats(target, 'entity', iocs);
    const final = synthesizeRisk(heuristicScore, aiData.ai_risk, geo.risk_level, infra.dns_age_days, correlation.score, campaign.confidence);

    const defense = generateDefensePlan(
      final.verdict, 
      final.score, 
      correlation, 
      campaign, 
      iocs, 
      { dns_age_days: infra.dns_age_days }
    );

    if (final.verdict !== 'safe') {
        DDC.syncDecision(final, routing.selected);
    }

    // Normalized Response Structure
    const response = {
        success: true,
        isSafeMode: limit.safeMode,
        metadata: { 
            target, 
            type: "entity", 
            region: routing.selected 
        },
        threat_intel: {
            geo,
            infrastructure: infra,
            behavior: { anomalies: [
                ...(spf === 'Missing' ? ['SPF Missing'] : []),
                ...(dmarc === 'Missing' ? ['DMARC Missing'] : [])
            ] },
            cluster: { id: aiData.legitimacy, confidence: 0.7, intent: "Business Verification" },
            correlation,
            ioc: iocs,
            mitre,
            campaign,
            defense
        },
        final: final
    };

    setInCache(cacheKey, response, 60, env);

    logAnalysis(request, {
        module: "company_intel",
        heuristic_score: heuristicScore,
        ai_score: aiData.ai_risk,
        final_verdict: final.verdict,
        mode: limit.safeMode ? "safe_mode" : "backend_mode",
        request_cost_ms: Date.now() - start
    });

    return createResponse(response);

  } catch (e: any) {
    if (e instanceof SecurityError) return createResponse({ error: e.message }, 400);
    return createResponse({ error: e.message }, 500);
  }
}
