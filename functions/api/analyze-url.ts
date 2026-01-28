import { handleUrlScan } from '../src/url_scanner';
import { createResponse } from '../src/utils/cors';

export const onRequestPost = async (context: any) => {
  return handleUrlScan(context.request, context.env).catch((err: any) => createResponse({ error: err.message }, 500));
};
