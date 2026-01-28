import { handleMessageAnalysis } from '../src/message_analyzer';
import { createResponse } from '../src/utils/cors';

export const onRequestPost = async (context: any) => {
  return handleMessageAnalysis(context.request, context.env).catch((err: any) => createResponse({ error: err.message }, 500));
};
