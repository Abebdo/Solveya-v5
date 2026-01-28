import { handleCoPilotQuery } from '../../src/copilot_api';
import { createResponse } from '../../src/utils/cors';

export const onRequestPost = async (context: any) => {
  return handleCoPilotQuery(context.request, context.env).catch((err: any) => createResponse({ error: err.message }, 500));
};
