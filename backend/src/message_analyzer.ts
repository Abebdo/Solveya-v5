
import { createResponse } from './utils/cors';
import { queryAI } from './utils/ai';
import { synthesizeRisk, getGeoIntel } from './utils/intel';
import { extractIOCs } from './engine/ioc';
import { correlateThreats } from './engine/correlation';
import { generateDefensePlan } from './engine/defense';
import { logAnalysis } from './utils/log';
import { sanitizeText, SecurityError } from './utils/sanitize';
import { verifyRequest } from './utils/auth';
import { checkThrottling } from './utils/rate_limit';
import { detectZeroDay } from './engine/zero_day';
import { getCacheKey, getFromCache, setInCache } from './utils/cache';
import { SharedIntelligence } from './engine/shared_state';
import { validateZeroTrust } from './utils/zero_trust';
import { checkFirewall } from './utils/firewall';
import { checkBotStatus } from './utils/bot_guard';
import { selectOptimalRegion } from './utils/load_balance';
import { DDC } from './engine/ddc';

export async function handleMessageAnalysis(request: Request, env: any) {
  const start = Date.now();
  
  // Phase 17: Load Balancing & Routing
  const routing = selectOptimalRegion(request);
  
  const zt = await validateZeroTrust(request, env);
  if (!zt.authorized) {
      return createResponse({ error: "Access Denied: Zero Trust Policy", details: zt.reason }, 403);
  }

  const firewall = checkFirewall(request, env);
  if (!firewall.allowed) {
      return createResponse({ error: "Firewall Blocked", blockType: firewall.blockType }, 403);
  }

  const bot = checkBotStatus(request);
  if (bot.action === 'block') {
      return createResponse({ error: "Bot Detected" }, 403);
  }

  const auth = await verifyRequest(request, env);
  if (!auth.valid) return createResponse({ error: auth.reason }, 401);

  const limit = await checkThrottling(request, env, 'message');
  if (!limit.allowed) return createResponse({ error: "Rate limit exceeded" }, 429);

  try {
    const { text } = await request.json() as { text: string };
    const cleanText = sanitizeText(text);
    if (!cleanText || cleanText.length < 5) return createResponse({ error: "Input invalid" }, 400);

    const cacheKey = await getCacheKey({ type: 'message', text: cleanText });
    const cachedResult = await getFromCache<any>(cacheKey, env);
    if (cachedResult) {
      SharedIntelligence.incrementSavedCalls();
      return createResponse({ ...cachedResult, cached: true });
    }

    const iocs = extractIOCs(cleanText);
    const zeroDay = detectZeroDay(cleanText, 'text');

    const triggers = [
      /urgent/i, /verify.*account/i, /bank/i, /suspended/i, /gift card/i,
      /crypto/i, /wallet/i, /password/i, /social security/i, /irs/i, /immediate action/i
    ];
    const heuristicScore = triggers.reduce((acc, t) => t.test(cleanText) ? acc + 15 : acc, 0) + zeroDay.riskScore;
    
    let aiData = { ai_risk: 0, intent: "unknown", explanation: "No analysis performed." };
    let skippedAI = false;

    const forceSafeMode = limit.safeMode || bot.action === 'throttle';

    if (forceSafeMode || (heuristicScore === 0 && iocs.domains.length === 0 && cleanText.length < 50)) {
        aiData = { ai_risk: 0, intent: "benign_chatter", explanation: "Safe mode or low signal." };
        skippedAI = true;
    } else {
        const systemPrompt = `
      You are Solveya, an advanced cybersecurity AI. Analyze the following message for threats.
      Focus on: Phishing, Social Engineering, Urgency, Impersonation, and Financial Fraud.

      Return a VALID JSON object with this exact schema:
      {
        "ai_risk": number (0-100),
        "intent": string (e.g. "Phishing", "Fraud", "Benign"),
        "flags": [{"id": number, "text": string, "severity": "low"|"warning"|"critical"}],
        "keywords": string[],
        "explanation": string (concise technical analysis)
      }
      Do not include markdown formatting. Just the JSON.
    `;
        try {
            const aiRes = await queryAI(cleanText, systemPrompt, { apiKey: env.OPENAI_API_KEY, provider: env.AI_PROVIDER });
            if(aiRes.ai_risk !== undefined) aiData = { ...aiData, ...aiRes };
        } catch(e) {}
    }

    const { correlation, mitre, campaign } = correlateThreats(cleanText, 'message', iocs);
    const final = synthesizeRisk(heuristicScore, aiData.ai_risk, "LOW", 9999, correlation.score, campaign.confidence);

    const anomalies = [...zeroDay.indicators];

    const defense = generateDefensePlan(
      final.verdict, 
      final.score, 
      correlation, 
      campaign, 
      iocs, 
      { anomalies }
    );

    // Phase 17: Sync to DDC
    if (final.verdict !== 'safe') {
        DDC.syncDecision(final, routing.selected);
        iocs.domains.forEach(d => DDC.syncIOC(d, routing.selected));
    }

    const response = {
        success: true,
        isSafeMode: skippedAI,
        metadata: { 
            size: cleanText.length, 
            type: "text/plain", 
            verified_id: zt.email,
            region: routing.selected, // Region info
            latency: routing.latency
        },
        threat_intel: {
            geo: getGeoIntel("unknown"), 
            infrastructure: { provider: "N/A", isp: "N/A", asn: "N/A", dns_age_days: 9999, ssl_issuer: "N/A" },
            behavior: { chain_length: 0, anomalies, redirects: [] },
            cluster: { id: campaign.id, confidence: campaign.confidence, intent: aiData.intent },
            correlation,
            ioc: iocs,
            mitre,
            campaign,
            defense
        },
        final: final
    };

    setInCache(cacheKey, response, 45, env);

    logAnalysis(request, {
        module: "message_analyzer",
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
