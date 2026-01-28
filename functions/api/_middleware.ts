
import { corsHeaders, createResponse } from '../src/utils/cors';
import { evaluateRequest } from '../src/security/ztp';

export const onRequest: PagesFunction = async (context) => {
  const { request, env, next } = context;

  // Handle CORS preflight
  if (request.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  // ZTP
  try {
      const ztp = await evaluateRequest(request, env);

      if (!ztp.allow) {
          console.warn(`ZTP Block: ${ztp.fingerprint_id} - ${ztp.reason}`);
          return createResponse({
              error: "Zero-Trust Access Denied",
              decision: ztp
          }, 403);
      }
  } catch (e) {
      console.error("ZTP Error:", e);
      return createResponse({ error: "Security Check Failed" }, 500);
  }

  // Proceed
  try {
      const response = await next();
      return response;
  } catch (err: any) {
      return createResponse({ error: err.message }, 500);
  }
};
