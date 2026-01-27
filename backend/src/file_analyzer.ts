
import { createResponse } from './utils/cors';
import { queryAI } from './utils/ai';
import { synthesizeRisk, getGeoIntel, getInfraIntel } from './utils/intel';
import { extractIOCs } from './engine/ioc';
import { correlateThreats } from './engine/correlation';
import { generateDefensePlan } from './engine/defense';
import { logAnalysis } from './utils/log';
import { validateFile, SecurityError } from './utils/sanitize';
import { verifyRequest } from './utils/auth';
import { checkThrottling } from './utils/rate_limit';
import { detectZeroDay } from './engine/zero_day';
import { getCacheKey, getFromCache, setInCache } from './utils/cache';
import { SharedIntelligence } from './engine/shared_state';
import { selectOptimalRegion } from './utils/load_balance';
import { DDC } from './engine/ddc';

function getEntropy(uint8: Uint8Array) {
    const freq = new Array(256).fill(0);
    uint8.forEach(b => freq[b]++);
    return freq.reduce((sum, count) => {
        if(count === 0) return sum;
        const p = count / uint8.length;
        return sum - (p * Math.log2(p));
    }, 0);
}

export async function handleFileAnalysis(request: Request, env: any) {
  const start = Date.now();
  const routing = selectOptimalRegion(request);

  const auth = await verifyRequest(request, env);
  if (!auth.valid) return createResponse({ error: auth.reason }, 401);

  const limit = await checkThrottling(request, env, 'file');
  if (!limit.allowed) return createResponse({ error: "Rate limit exceeded" }, 429);

  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    if (!file) return createResponse({ error: "No file" }, 400);

    validateFile(file);

    const buffer = await file.arrayBuffer();
    const uint8 = new Uint8Array(buffer);
    
    const previewHash = await getCacheKey({ name: file.name, size: file.size, header: uint8.slice(0, 100) });
    const cachedResult = getFromCache<any>(previewHash);
    if (cachedResult) {
        SharedIntelligence.incrementSavedCalls();
        return createResponse({ ...cachedResult, cached: true });
    }

    const entropy = getEntropy(uint8);
    const iocs = extractIOCs(file.name); // Usually extract strings here in real app
    
    const zeroDay = detectZeroDay(file.name, 'metadata');

    let heuristicScore = entropy > 7 ? 60 : 10;
    if(file.name.endsWith('.exe') || file.name.endsWith('.dll')) heuristicScore += 20;
    heuristicScore += zeroDay.riskScore;

    let aiData = { ai_risk: 0, intent: "unknown" };
    let skippedAI = false;

    if (limit.safeMode || (entropy < 5 && (file.type === 'text/plain' || file.type === 'image/png'))) {
        aiData = { ai_risk: 5, intent: "benign" };
        skippedAI = true;
    } else {
        const systemPrompt = `Analyze file metadata. Output JSON: { "ai_risk": number, "intent": "string" }`;
        try {
            const aiRes = await queryAI(file.name, systemPrompt, { apiKey: env.OPENAI_API_KEY, provider: env.AI_PROVIDER });
            if(aiRes.ai_risk !== undefined) aiData = aiRes;
        } catch(e) {}
    }

    const { correlation, mitre, campaign } = correlateThreats(file.name, 'file', iocs);
    const final = synthesizeRisk(heuristicScore, aiData.ai_risk, "LOW", 999, correlation.score, campaign.confidence);

    const anomalies = entropy > 7 ? ["High Entropy"] : [];
    if (zeroDay.isZeroDay) anomalies.push(...zeroDay.indicators);

    const defense = generateDefensePlan(
      final.verdict, 
      final.score, 
      correlation, 
      campaign, 
      iocs, 
      { entropy: entropy.toFixed(2), anomalies }
    );

    if (final.verdict !== 'safe') {
        DDC.syncDecision(final, routing.selected);
    }

    // Normalized Response Structure
    const response = {
        success: true,
        isSafeMode: skippedAI,
        metadata: { 
            filename: file.name, 
            size: file.size, 
            type: file.type,
            region: routing.selected 
        },
        threat_intel: {
            geo: getGeoIntel("local"),
            infrastructure: { provider: "Local Upload", entropy: entropy.toFixed(2) },
            behavior: { anomalies },
            cluster: { id: campaign.id, confidence: campaign.confidence, intent: aiData.intent },
            correlation,
            ioc: iocs,
            mitre,
            campaign,
            defense
        },
        final: final
    };

    setInCache(previewHash, response, 60, env);

    logAnalysis(request, {
        module: "file_analyzer",
        heuristic_score: heuristicScore,
        ai_score: aiData.ai_risk,
        final_verdict: final.verdict,
        mode: skippedAI ? "safe_mode" : "backend_mode",
        request_cost_ms: Date.now() - start
    });

    return createResponse(response);

  } catch (e: any) {
    if (e instanceof SecurityError) return createResponse({ error: e.message }, 400);
    return createResponse({ error: e.message }, 500);
  }
}
