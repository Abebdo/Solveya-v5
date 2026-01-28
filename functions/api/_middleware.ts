import { createResponse, corsHeaders } from '../src/utils/cors';
import { evaluateRequest } from '../src/security/ztp';

export const onRequest = async (context: any) => {
  const { request, next, env } = context;

  // Handle CORS preflight
  if (request.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
      // Apply Zero-Trust Policy to all API requests
      const ztp = await evaluateRequest(request, env);

      if (!ztp.allow) {
          // Log block (console.warn is captured in Pages logs)
          console.warn(`ZTP Block: ${ztp.fingerprint_id} - ${ztp.reason}`);
          return createResponse({
              error: "Zero-Trust Access Denied",
              decision: ztp
          }, 403);
      }

      // Pass control to the next handler
      const response = await next();

      // If WebSocket upgrade (Status 101), return immediately (headers interfere with upgrade)
      if (response.status === 101) return response;

      // Ensure CORS headers are on the response (if not already handled by createResponse)
      // Note: Pages Functions might accumulate headers, but explicit setting is safer.
      const newHeaders = new Headers(response.headers);
      Object.entries(corsHeaders).forEach(([k, v]) => newHeaders.set(k, v));

      return new Response(response.body, {
          status: response.status,
          statusText: response.statusText,
          headers: newHeaders
      });

  } catch (err: any) {
      return createResponse({ error: "Middleware Error: " + err.message }, 500);
  }
};
