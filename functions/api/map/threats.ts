import { handleThreatMap } from '../../src/threat_map';

export const onRequestGet: PagesFunction = async (context) => {
  return handleThreatMap(context.request, context.env);
};
