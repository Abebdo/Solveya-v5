import { handleCompanyIntel } from '../src/company_intel';
import { createResponse } from '../src/utils/cors';

export const onRequestPost = async (context: any) => {
  return handleCompanyIntel(context.request, context.env).catch((err: any) => createResponse({ error: err.message }, 500));
};
