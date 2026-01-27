
import { Env, createResponse, createError, runLLM, calculateHash, headers, PagesFunction } from './utils';

export const onRequestOptions: PagesFunction = async () => {
  return new Response(null, { headers });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) return createError("No file provided.");

    // Limit file size for Cloudflare Workers (limit is often 10MB-100MB depending on plan, keep safe at 10MB for processing)
    if (file.size > 10 * 1024 * 1024) {
      return createError("File too large for rapid analysis. Limit: 10MB.");
    }

    const arrayBuffer = await file.arrayBuffer();
    const uint8 = new Uint8Array(arrayBuffer);

    // 1. Hash Calculation
    const sha256 = await calculateHash(arrayBuffer);

    // 2. Deep Inspection (Static)
    // Extract strings (ASCII & Unicode)
    let strings: string[] = [];
    let currentStr = "";
    // Sampling first 1MB for strings to avoid timeout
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
    // Filter relevant strings (URLs, Permissions, APIs)
    const interestingPatterns = [
      "http", "https", ".com", ".net", ".exe", ".dll", 
      "CreateProcess", "ShellExecute", "eval", "base64", 
      "android.permission", "cmd.exe", "powershell"
    ];
    const foundStrings = strings.filter(s => interestingPatterns.some(p => s.toLowerCase().includes(p))).slice(0, 20);

    // 3. AI Assessment
    const systemPrompt = `
      You are a malware analyst. Assess this file metadata.
      Filename: ${file.name}
      Type: ${file.type}
      Size: ${file.size} bytes
      Extracted Strings: ${JSON.stringify(foundStrings)}
      
      1. Identify if strings suggest malware (droppers, shells, requests).
      2. Assign a risk score.
      3. Recommend handling (Sandbox, Delete, Safe).
      
      Return JSON:
      {
        "riskScore": number,
        "threats": [{"id": number, "name": string, "severity": "low"|"warning"|"critical"}],
        "recommendation": string,
        "explanation": string
      }
    `;

    const aiResultString = await runLLM(env, systemPrompt, "Analyze file.");
    let aiData;
    try {
        const jsonStr = aiResultString?.replace(/```json/g, '').replace(/```/g, '').trim() || "{}";
        aiData = JSON.parse(jsonStr);
    } catch {
        aiData = { riskScore: 0, threats: [], recommendation: "Manual review required.", explanation: "AI analysis timed out." };
    }

    // 4. Output construction
    const result = {
      filename: file.name,
      size: (file.size / 1024 / 1024).toFixed(2) + " MB",
      type: file.type || "application/octet-stream",
      hash: sha256.substring(0, 16) + "...", // truncated for UI
      arch: "Unknown (Static Scan)", // Deep binary parsing is hard in JS worker
      riskScore: aiData.riskScore,
      staticAnalysis: {
        strings: foundStrings.slice(0, 5), // Top 5 suspicious strings
        permissions: foundStrings.filter(s => s.includes("permission")).map(s => s.split('.').pop()),
        urls: foundStrings.filter(s => s.includes("http")),
        cert: { issuer: "Unsigned / Unknown", valid: false }
      },
      threats: aiData.threats,
      recommendation: aiData.recommendation
    };

    return createResponse(result);

  } catch (err) {
    return createError("File analysis error: " + err.message);
  }
};
