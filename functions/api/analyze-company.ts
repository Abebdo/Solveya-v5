import { handleCompanyIntel } from '../src/company_intel';

export const onRequestPost: PagesFunction = async (context) => {
  return handleCompanyIntel(context.request, context.env);
};
