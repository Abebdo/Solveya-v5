import { handleFileAnalysis } from '../src/file_analyzer';
import { createResponse } from '../src/utils/cors';

export const onRequestPost = async (context: any) => {
  return handleFileAnalysis(context.request, context.env).catch((err: any) => createResponse({ error: err.message }, 500));
};
