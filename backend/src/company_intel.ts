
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

    let heuristicScore = 0;
    if(infra.dns_age_days < 30) heuristicScore += 40;

    let aiData = { ai_risk: 20, legitimacy: "unverified" };
    
    if (!limit.safeMode) {
        const systemPrompt = `Analyze entity legitimacy. Output JSON: { "ai_risk": number, "legitimacy": "string" }`;
        try {
            const aiRes = await queryAI(target, systemPrompt, { apiKey: env.OPENAI_API_KEY, provider: env.AI_PROVIDER });
            if(aiRes.ai_risk !== undefined) aiData = aiRes;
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
            behavior: { anomalies: [] }, // Specific behavior logic could go here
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
