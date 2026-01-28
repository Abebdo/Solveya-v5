import { handleTelemetryStream } from '../../src/ws/stream';

export const onRequestGet = async (context: any) => {
  return handleTelemetryStream(context.request, context.env);
};
