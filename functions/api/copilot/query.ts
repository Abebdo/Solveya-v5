import { handleCoPilotQuery } from '../../src/copilot_api';

export const onRequestPost: PagesFunction = async (context) => {
  return handleCoPilotQuery(context.request, context.env);
};
