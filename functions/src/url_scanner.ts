
import { createResponse } from './utils/cors';
import { queryAI } from './utils/ai';
import { getGeoIntel, getInfraIntel, synthesizeRisk } from './utils/intel';
import { extractIOCs } from './engine/ioc';
import { correlateThreats } from './engine/correlation';
import { generateDefensePlan } from './engine/defense';
import { logAnalysis } from './utils/log';
import { sanitizeUrl, SecurityError } from './utils/sanitize';
import { verifyRequest } from './utils/auth';
import { checkThrottling } from './utils/rate_limit';
import { detectZeroDay } from './engine/zero_day';
import { getCacheKey, getFromCache, setInCache } from './utils/cache';
import { SharedIntelligence } from './engine/shared_state';
import { validateZeroTrust } from './utils/zero_trust';
import { checkFirewall } from './utils/firewall';
import { analyzeDNS } from './utils/dns_guard';
import { selectOptimalRegion } from './utils/load_balance';
import { DDC } from './engine/ddc';
import { dnsLookup, rdapLookup } from './utils/net';

export async function handleUrlScan(request: Request, env: any) {
  const start = Date.now();
  const routing = selectOptimalRegion(request);

  const zt = await validateZeroTrust(request, env);
  if (!zt.authorized) return createResponse({ error: zt.reason }, 403);

  const firewall = checkFirewall(request, env);
  if (!firewall.allowed) return createResponse({ error: "Firewall Blocked" }, 403);

  const auth = await verifyRequest(request, env);
  if (!auth.valid) return createResponse({ error: auth.reason }, 401);

  const limit = await checkThrottling(request, env, 'url');
  if (!limit.allowed) return createResponse({ error: "Rate limit exceeded" }, 429);

  try {
    const { url } = await request.json() as { url: string };
    const cleanUrl = sanitizeUrl(url);

    const cacheKey = await getCacheKey({ type: 'url', url: cleanUrl });
    const cachedResult = await getFromCache<any>(cacheKey, env);
    if (cachedResult) {
      SharedIntelligence.incrementSavedCalls();
      return createResponse({ ...cachedResult, cached: true });
    }

    let hostname = cleanUrl;
    try { hostname = new URL(cleanUrl).hostname; } catch(e) {}

    // Real Redirect Tracing
    let targetUrl = cleanUrl;
    if (!targetUrl.startsWith('http')) targetUrl = 'https://' + targetUrl;

    const redirects: any[] = [];
    let finalUrl = targetUrl;
    let finalDomain = hostname;

    try {
      let currentUrl = targetUrl;
      let hops = 0;
      while (hops < 5) {
        const res = await fetch(currentUrl, { method: 'HEAD', redirect: 'manual' });
        const location = res.headers.get('location');
        const server = res.headers.get('server') || "Unknown";

        redirects.push({
          url: currentUrl,
          status: res.status,
          server: server
        });

        if (location) {
            try {
                currentUrl = new URL(location, currentUrl).toString();
            } catch { break; }
            hops++;
        } else {
            break;
        }
      }
      if (redirects.length > 0) {
          finalUrl = redirects[redirects.length - 1].url;
          finalDomain = new URL(finalUrl).hostname;
      }
    } catch (e) {
      console.warn("Trace failed", e);
    }

    // Network Intelligence (Real)
    const [dnsRecords, rdapData] = await Promise.all([
      dnsLookup(finalDomain, 'A'),
      rdapLookup(finalDomain)
    ]);

    const iocs = extractIOCs(cleanUrl); 
    const geo = getGeoIntel(finalDomain);
    const infra = getInfraIntel(finalDomain);
    const dnsRep = analyzeDNS(finalDomain);
    const zeroDay = detectZeroDay(cleanUrl, 'url');

    // Overlay Real Data on Infra Intel
    if (rdapData) {
        const data = rdapData as any;
        const createdDate = data?.events?.find((e: any) => e.eventAction === 'registration')?.eventDate;
        if (createdDate) {
            const daysOld = Math.floor((new Date().getTime() - new Date(createdDate).getTime()) / (1000 * 60 * 60 * 24));
            infra.dns_age_days = daysOld;
        }
        const registrar = data?.entities?.[0]?.vcardArray?.[1]?.find((x: any) => x[0] === 'fn')?.[3];
        if (registrar) infra.provider = registrar;
    }

    // Anomaly Aggregation
    const anomalies = [
        ...(hostname.includes('xn--') ? ["Punycode Domain"] : []), 
        ...zeroDay.indicators,
        ...dnsRep.flags
    ];

    let heuristicScore = zeroDay.riskScore + (100 - dnsRep.score);
    if (infra.dns_age_days < 7) heuristicScore += 50;

    let aiData = { ai_risk: 0, intent: "unknown" };
    let skippedAI = false;

    if (limit.safeMode || (infra.dns_age_days > 120 && infra.ssl_valid && anomalies.length === 0)) {
        aiData = { ai_risk: 5, intent: "legitimate" };
        skippedAI = true;
    } else {
        const systemPrompt = `Analyze URL. Output JSON: { "ai_risk": number, "intent": "string" }`;
        try {
            const aiRes = await queryAI(cleanUrl, systemPrompt, { apiKey: env.OPENAI_API_KEY, provider: env.AI_PROVIDER });
            if(aiRes.ai_risk !== undefined) aiData = aiRes;
        } catch(e) {}
    }

    const { correlation, mitre, campaign } = correlateThreats(cleanUrl, 'url', iocs);
    const final = synthesizeRisk(heuristicScore, aiData.ai_risk, geo.risk_level, infra.dns_age_days, correlation.score, campaign.confidence);

    const defense = generateDefensePlan(
      final.verdict, 
      final.score, 
      correlation, 
      campaign, 
      iocs, 
      { dns_age_days: infra.dns_age_days, anomalies }
    );

    if (final.verdict !== 'safe') {
        DDC.syncDecision(final, routing.selected);
        iocs.domains.forEach(d => DDC.syncIOC(d, routing.selected));
    }

    const response = {
        success: true,
        isSafeMode: skippedAI,
        metadata: { 
            target: cleanUrl, 
            type: "url", 
            dns_trust: dnsRep.score, 
            region: routing.selected,
            latency: routing.latency
        },
        threat_intel: {
            geo,
            infrastructure: infra,
            behavior: { chain_length: redirects.length, anomalies, redirects },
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
        module: "url_scanner",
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
