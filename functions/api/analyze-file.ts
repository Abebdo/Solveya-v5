import { handleFileAnalysis } from '../src/file_analyzer';

export const onRequestPost: PagesFunction = async (context) => {
  return handleFileAnalysis(context.request, context.env);
};
