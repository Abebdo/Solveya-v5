
import { queryAI } from '../utils/ai';

export async function generateCoPilotResponse(
  context: any, 
  message: string | null, 
  module: string,
  env: any
) {
  // If no specific user message, generate a proactive executive summary (Insight Mode)
  const isInsightMode = !message;

  const systemPrompt = `
    You are 'Lucid Sentinel', an elite cybersecurity AI co-pilot for the Solveya platform.
    Your goal is to assist security analysts by interpreting technical threat data.
    
    TONE: Professional, concise, slightly futuristic, authoritative but helpful.
    
    CONTEXT DATA provided:
    - Module: ${module}
    - Verdict: ${context?.final?.verdict || 'Unknown'}
    - Risk Score: ${context?.final?.score || 0}
    - Threat Intel: ${JSON.stringify(context?.threat_intel || {})}
    
    OUTPUT FORMAT:
    You MUST return valid JSON.
    { "response": "string" }
    
    ${isInsightMode ? `
    TASK: Provide a "Tactical Insight" summary.
    1. Briefly explain WHY the verdict was reached.
    2. Highlight the most critical indicator (IOC, behavior, or correlation).
    3. Suggest one immediate next step for the analyst.
    Keep it under 3 short sentences.
    ` : `
    TASK: Answer the user's question based strictly on the provided context.
    User Question: "${message}"
    If the user asks about something not in the data, speculate based on general security knowledge but clarify it is speculation.
    Keep answers under 50 words unless detailed technical explanation is requested.
    `}
  `;

  try {
    const aiResponse = await queryAI(
      message || "Generate insight", 
      systemPrompt, 
      { apiKey: env.OPENAI_API_KEY, provider: env.AI_PROVIDER }
    );
    
    // Normalize response: Extract string from JSON object if needed
    let replyText = "Analysis Complete.";
    if (typeof aiResponse === 'string') {
        replyText = aiResponse;
    } else if (aiResponse && typeof aiResponse === 'object') {
        replyText = aiResponse.response || aiResponse.message || aiResponse.reply || JSON.stringify(aiResponse);
    }

    return {
      reply: replyText,
      insights: isInsightMode ? ["Analysis Complete", "Context Loaded"] : [],
      recommendations: context?.threat_intel?.defense?.recommended_steps || []
    };
  } catch (error) {
    console.error("CoPilot Error:", error);
    return {
      reply: "Neural link unstable. Unable to process query at this time.",
      insights: [],
      recommendations: []
    };
  }
}
