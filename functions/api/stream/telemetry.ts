import { handleTelemetryStream } from '../../src/ws/stream';

export const onRequestGet: PagesFunction = async (context) => {
  return handleTelemetryStream(context.request, context.env);
};
