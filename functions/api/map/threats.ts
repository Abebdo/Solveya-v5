import { handleThreatMap } from '../../src/threat_map';
import { createResponse } from '../../src/utils/cors';

export const onRequestGet = async (context: any) => {
  return handleThreatMap(context.request, context.env).catch((err: any) => createResponse({ error: err.message }, 500));
};
