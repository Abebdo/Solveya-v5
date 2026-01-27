
import { createResponse } from './utils/cors';
import { generateCoPilotResponse } from './engine/copilot';
import { logAnalysis } from './utils/log';

export async function handleCoPilotQuery(request: Request, env: any) {
  try {
    const body = await request.json() as { module: string, context: any, message?: string };
    
    if (!body.context) {
      return createResponse({ reply: "No active analysis context found. Please run a scan first." });
    }

    const result = await generateCoPilotResponse(body.context, body.message || null, body.module, env);

    logAnalysis(request, {
        module: "copilot",
        heuristic_score: 0,
        ai_score: 0,
        final_verdict: "interaction",
        mode: "backend_mode",
        details: { query: body.message }
    });

    return createResponse(result);

  } catch (e: any) {
    return createResponse({ error: e.message }, 500);
  }
}
