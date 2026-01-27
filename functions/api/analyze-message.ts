
import { Env, createResponse, createError, runLLM, sanitizeText, headers, PagesFunction } from './utils';

export const onRequestOptions: PagesFunction = async () => {
  return new Response(null, { headers });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  try {
    const { text } = await request.json() as { text: string };

    if (!text) return createError("No text provided.");

    // 1. Validation & Sanitization
    const cleanText = sanitizeText(text);

    // 2. Static Signatures Layer (Regex)
    const riskKeywords = [
      /urgent/i, /verify.*account/i, /bank/i, /suspended/i, /gift card/i, 
      /crypto/i, /wallet/i, /password/i, /social security/i, /irs/i, /immediate action/i
    ];
    const staticMatches = riskKeywords.filter(regex => regex.test(cleanText));
    const staticScore = (staticMatches.length / riskKeywords.length) * 100;

    // 3. Reasoning Layer (LLM)
    const systemPrompt = `
      You are Solveya, an advanced cybersecurity AI. Analyze the following message for threats.
      Focus on: Phishing, Social Engineering, Urgency, Impersonation, and Financial Fraud.
      
      Return a VALID JSON object with this exact schema:
      {
        "riskScore": number (0-100),
        "threatLevel": string ("LOW" | "MEDIUM" | "HIGH" | "CRITICAL"),
        "flags": [{"id": number, "text": string, "severity": "low"|"warning"|"critical"}],
        "keywords": string[],
        "rewrite": string (a safe, neutral version of the message),
        "explanation": string (concise technical analysis)
      }
      Do not include markdown formatting. Just the JSON.
    `;

    const aiResultString = await runLLM(env, systemPrompt, cleanText);
    
    let result;
    try {
      // Clean potential markdown code blocks if the model adds them
      const jsonStr = aiResultString?.replace(/```json/g, '').replace(/```/g, '').trim() || "{}";
      result = JSON.parse(jsonStr);
    } catch (e) {
      console.error("Failed to parse AI response", e);
      // Fallback if AI fails or returns bad JSON
      result = {
        riskScore: Math.min(staticScore + 20, 100), // Fallback scoring
        threatLevel: staticScore > 50 ? "HIGH" : "LOW",
        flags: [{ id: 1, text: "Static keyword match detected", severity: "warning" }],
        keywords: ["Detected via heuristic fallback"],
        rewrite: cleanText,
        explanation: "AI analysis unavailable. Risk score based on keyword density."
      };
    }

    // 4. Final Scoring Adjustment (Multi-factor)
    // If AI score is low but we found many keywords, bump it up.
    if (staticMatches.length > 2 && result.riskScore < 50) {
      result.riskScore = 65;
      result.threatLevel = "MEDIUM";
      result.explanation += " (Score adjusted due to high density of suspicious keywords).";
    }

    return createResponse(result);

  } catch (err) {
    return createError("Internal analysis error: " + err.message, 500);
  }
};
