import { handleMessageAnalysis } from '../src/message_analyzer';

export const onRequestPost: PagesFunction = async (context) => {
  return handleMessageAnalysis(context.request, context.env);
};
