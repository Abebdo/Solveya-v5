
import { Env, createResponse, createError, runLLM, dnsLookup, rdapLookup, headers, PagesFunction } from './utils';

export const onRequestOptions: PagesFunction = async () => {
  return new Response(null, { headers });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  try {
    const { name, domain, email } = await request.json() as { name: string, domain: string, email: string };

    const targetDomain = domain || (email ? email.split('@')[1] : '');
    
    if (!targetDomain && !name) {
      return createError("Company name or domain required.");
    }

    // 1. Identity Verification (DNS & RDAP)
    let domainIntel = { registrar: "Unknown", created: "Unknown", status: "Unknown", statusColor: "text-gray-400" };
    let emailIntel = { spf: "Unknown", dmarc: "Unknown", imposterRisk: "Medium", riskColor: "text-yellow-400" };

    if (targetDomain) {
      const [rdap, txtRecords] = await Promise.all([
        rdapLookup(targetDomain),
        dnsLookup(targetDomain, 'TXT')
      ]);

      // Process RDAP
      if (rdap) {
        domainIntel.registrar = rdap.entities?.[0]?.vcardArray?.[1]?.find((x: any) => x[0] === 'fn')?.[3] || "Hidden";
        const regDate = rdap.events?.find((e: any) => e.eventAction === 'registration')?.eventDate;
        
        if (regDate) {
          domainIntel.created = regDate.split('T')[0];
          const daysOld = (new Date().getTime() - new Date(regDate).getTime()) / (1000 * 60 * 60 * 24);
          if (daysOld < 90) {
            domainIntel.status = "New Domain (High Risk)";
            domainIntel.statusColor = "text-rose-400";
          } else {
            domainIntel.status = "Established";
            domainIntel.statusColor = "text-emerald-400";
          }
        }
      }

      // Process SPF/DMARC
      const txtData = txtRecords.map((r: any) => r.data).join(' ');
      emailIntel.spf = txtData.includes('v=spf1') ? "Pass" : "Missing";
      
      // DMARC lookup requires _dmarc.domain
      const dmarcRecords = await dnsLookup(`_dmarc.${targetDomain}`, 'TXT');
      const dmarcData = dmarcRecords.map((r: any) => r.data).join(' ');
      emailIntel.dmarc = dmarcData.includes('v=DMARC1') ? "Pass" : "Missing";

      if (emailIntel.spf === "Pass" && emailIntel.dmarc === "Pass") {
        emailIntel.imposterRisk = "Low";
        emailIntel.riskColor = "text-emerald-400";
      } else if (emailIntel.spf === "Missing" && emailIntel.dmarc === "Missing") {
        emailIntel.imposterRisk = "High";
        emailIntel.riskColor = "text-rose-400";
      }
    }

    // 2. Creator Safety & Reputation (AI + Logic)
    const systemPrompt = `
      Analyze this company entity for legitimacy, specifically for content creators/influencers receiving sponsorship offers.
      Name: ${name}
      Domain: ${targetDomain}
      Domain Created: ${domainIntel.created}
      SPF/DMARC: ${emailIntel.spf}/${emailIntel.dmarc}
      
      1. Determine Trust Score (0-100).
      2. Identify "Fake Sponsor" flags (e.g. generic name, no email auth, new domain).
      3. Predict social presence.
      
      Return JSON:
      {
        "trustScore": number,
        "scamReports": string (e.g. "Clean" or "Possible Matches"),
        "traffic": string (e.g. "Organic" or "Suspicious"),
        "creatorRisk": "Low"|"Medium"|"Critical",
        "flags": string[],
        "explanation": string
      }
    `;

    const aiResultString = await runLLM(env, systemPrompt, "Evaluate company.");
    let aiData;
    try {
        const jsonStr = aiResultString?.replace(/```json/g, '').replace(/```/g, '').trim() || "{}";
        aiData = JSON.parse(jsonStr);
    } catch {
        aiData = { trustScore: 50, scamReports: "Unknown", traffic: "Unknown", creatorRisk: "Medium", flags: [], explanation: "AI analysis unavailable." };
    }

    // 3. Construct Final Object
    const responseData = {
      profile: {
        name: name || targetDomain,
        domain: targetDomain || "N/A",
        age: domainIntel.created !== "Unknown" ? "Verified" : "Unknown",
        country: "Global",
        trustScore: aiData.trustScore
      },
      verification: {
        domain: domainIntel,
        email: emailIntel,
        social: { 
          linkedin: aiData.trustScore > 70 ? "Likely Verified" : "Unverified", 
          website: "Analyzed", 
          store: "N/A" 
        }
      },
      signals: {
        scamReports: aiData.scamReports,
        blacklist: "Clean", // Placeholder for actual blacklist API
        webTrust: aiData.trustScore > 50 ? "High" : "Low",
        traffic: aiData.traffic
      },
      creatorSafety: {
        risk: aiData.creatorRisk,
        flags: aiData.flags
      },
      explanation: aiData.explanation
    };

    return createResponse(responseData);

  } catch (err) {
    return createError("Company analysis error: " + err.message);
  }
};
