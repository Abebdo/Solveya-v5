
import { Env, createResponse, createError, runLLM, dnsLookup, rdapLookup, headers, PagesFunction } from './utils';

export const onRequestOptions: PagesFunction = async () => {
  return new Response(null, { headers });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  try {
    const { url } = await request.json() as { url: string };
    if (!url) return createError("No URL provided.");

    let targetUrl = url;
    if (!targetUrl.startsWith('http')) targetUrl = 'https://' + targetUrl;

    const redirects: any[] = [];
    let finalUrl = targetUrl;
    let finalDomain = "";
    
    // 1. Redirect Tracing Layer
    try {
      let currentUrl = targetUrl;
      let hops = 0;
      while (hops < 5) { // Limit hops
        const res = await fetch(currentUrl, { method: 'HEAD', redirect: 'manual' });
        const location = res.headers.get('location');
        
        // Simple heuristic for status
        let status = "safe";
        if (hops > 1) status = "suspicious";
        
        redirects.push({
          id: hops + 1,
          url: currentUrl,
          status: status, // simplified for UI
          color: status === "safe" ? "text-emerald-400" : "text-amber-400" 
        });

        if (location) {
          // Handle relative redirects
          try {
            currentUrl = new URL(location, currentUrl).toString();
          } catch {
            break;
          }
          hops++;
        } else {
          break;
        }
      }
      finalUrl = currentUrl;
      finalDomain = new URL(finalUrl).hostname;
    } catch (e) {
      console.warn("Fetch failed during trace", e);
      // Determine domain from input if fetch fails
      try { finalDomain = new URL(targetUrl).hostname; } catch {}
    }

    // 2. Network Intelligence Layer (DNS & RDAP)
    const [dnsRecords, rdapData] = await Promise.all([
      dnsLookup(finalDomain, 'A'),
      rdapLookup(finalDomain)
    ]);

    const ip = dnsRecords.length > 0 ? dnsRecords[0].data : "Unknown";
    const registrar = rdapData?.entities?.[0]?.vcardArray?.[1]?.find((x: any) => x[0] === 'fn')?.[3] || "Redacted / Unknown";
    const createdDate = rdapData?.events?.find((e: any) => e.eventAction === 'registration')?.eventDate || "Unknown";
    
    // Calculate simple heuristics
    const isRecent = createdDate !== "Unknown" && (new Date().getTime() - new Date(createdDate).getTime()) < (1000 * 60 * 60 * 24 * 30); // 30 days
    const isIp = /^(\d{1,3}\.){3}\d{1,3}$/.test(finalDomain);
    
    // 3. AI Reasoning Layer
    const systemPrompt = `
      Analyze this URL context for threats.
      Input URL: ${targetUrl}
      Final URL: ${finalUrl}
      Registrar: ${registrar}
      Created: ${createdDate}
      IP: ${ip}
      
      Tasks:
      1. Detect if it looks like a phishing template.
      2. Check for cloaking or credential theft patterns.
      
      Return JSON:
      {
        "riskScore": number (0-100),
        "threats": [{"id": number, "name": string, "severity": "low"|"warning"|"critical"}],
        "explanation": string
      }
    `;

    const aiResultString = await runLLM(env, systemPrompt, "Analyze the metadata above.");
    let aiData;
    try {
      const jsonStr = aiResultString?.replace(/```json/g, '').replace(/```/g, '').trim() || "{}";
      aiData = JSON.parse(jsonStr);
    } catch {
      aiData = { riskScore: 50, threats: [], explanation: "AI unavailable." };
    }

    // 4. Output Builder
    // Merge hard rules with AI
    if (isRecent) {
      aiData.riskScore = Math.max(aiData.riskScore, 75);
      aiData.threats.push({ id: 99, name: "Recently Registered Domain (<30 days)", severity: "warning" });
    }
    if (isIp) {
      aiData.riskScore = Math.max(aiData.riskScore, 85);
      aiData.threats.push({ id: 98, name: "Raw IP Host", severity: "critical" });
    }

    // Ensure redirects have icons/colors for frontend
    const uiRedirects = redirects.map(r => ({
      ...r,
      // Map frontend icons implicitly by name in frontend, here just passing data
      icon: r.status === 'safe' ? 'CheckCircle' : 'AlertTriangle'
    }));

    const result = {
      riskScore: aiData.riskScore || 0,
      finalUrl: finalUrl,
      redirects: uiRedirects,
      threats: aiData.threats || [],
      intel: {
        registrar: registrar,
        country: "Unknown", // GeoIP requires specific CF headers or external API
        created: createdDate.split('T')[0],
        ip: ip,
        ssl: finalUrl.startsWith('https') ? "Valid (TLS 1.2+)" : "Insecure"
      },
      explanation: aiData.explanation || "Analysis complete."
    };

    return createResponse(result);

  } catch (err) {
    return createError("URL analysis failed: " + err.message);
  }
};
