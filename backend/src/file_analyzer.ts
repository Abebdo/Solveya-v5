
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
import { calculateHash } from './utils/hash';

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
    
    const hash = await calculateHash(buffer);
    const cacheKey = await getCacheKey({ hash });
    const cachedResult = getFromCache<any>(cacheKey);
    if (cachedResult) {
        SharedIntelligence.incrementSavedCalls();
        return createResponse({ ...cachedResult, cached: true });
    }

    const entropy = getEntropy(uint8);

    // Real String Extraction
    let strings: string[] = [];
    let currentStr = "";
    const scanLimit = Math.min(uint8.length, 1024 * 1024);

    for (let i = 0; i < scanLimit; i++) {
      const char = uint8[i];
      if ((char >= 32 && char <= 126)) { // Printable ASCII
        currentStr += String.fromCharCode(char);
      } else {
        if (currentStr.length > 4) strings.push(currentStr);
        currentStr = "";
      }
    }

    const interestingPatterns = [
      "http", "https", ".com", ".net", ".exe", ".dll",
      "CreateProcess", "ShellExecute", "eval", "base64",
      "android.permission", "cmd.exe", "powershell"
    ];
    const foundStrings = strings.filter(s => interestingPatterns.some(p => s.toLowerCase().includes(p)));

    // Extract IOCs from found strings
    const contentText = foundStrings.join(' ');
    const iocs = extractIOCs(file.name + ' ' + contentText);
    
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
            hash,
            region: routing.selected 
        },
        threat_intel: {
            geo: getGeoIntel("local"),
            infrastructure: { provider: "Local Upload", entropy: entropy.toFixed(2) },
            behavior: {
                anomalies,
                strings: foundStrings.slice(0, 20) // Top interesting strings
            },
            cluster: { id: campaign.id, confidence: campaign.confidence, intent: aiData.intent },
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
