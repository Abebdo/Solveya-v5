
import router from './router';
import { corsHeaders, createResponse } from './src/utils/cors';
import { evaluateRequest } from './src/security/ztp';

export default {
  async fetch(request: Request, env: any, ctx: any) {
    // Handle CORS preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    const url = new URL(request.url);

    // Apply Zero-Trust Policy to API Endpoints
    if (url.pathname.startsWith('/api/')) {
        const ztp = await evaluateRequest(request, env);
        
        // Pass ZTP context to the router via request cloning or header injection
        // Here we just enforce the block.
        if (!ztp.allow) {
            console.warn(`ZTP Block: ${ztp.fingerprint_id} - ${ztp.reason}`);
            return createResponse({
                error: "Zero-Trust Access Denied",
                decision: ztp
            }, 403);
        }
    }

    return router.handle(request, env, ctx);
  }
};
