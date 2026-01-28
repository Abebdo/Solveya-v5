import { handleUrlScan } from '../src/url_scanner';

export const onRequestPost: PagesFunction = async (context) => {
  return handleUrlScan(context.request, context.env);
};
