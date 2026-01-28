
import { Router } from 'itty-router';
import { handleMessageAnalysis } from './src/message_analyzer';
import { handleUrlScan } from './src/url_scanner';
import { handleFileAnalysis } from './src/file_analyzer';
import { handleCompanyIntel } from './src/company_intel';
import { handleThreatMap } from './src/threat_map';
import { handleTelemetryStream } from './src/ws/stream';
import { handleCoPilotQuery } from './src/copilot_api';
import { createResponse, corsHeaders } from './src/utils/cors';

const router = Router();

// Middleware for error handling
const safeHandle = (handler: Function) => (req: Request, env: any) => 
  handler(req, env).catch((err: any) => createResponse({ error: err.message }, 500));

// Routes
router.post('/api/analyze-message', safeHandle(handleMessageAnalysis));
router.post('/api/analyze-url', safeHandle(handleUrlScan));
router.post('/api/analyze-file', safeHandle(handleFileAnalysis));
router.post('/api/analyze-company', safeHandle(handleCompanyIntel));
router.post('/api/copilot/query', safeHandle(handleCoPilotQuery)); // New Co-Pilot Route
router.get('/api/map/threats', safeHandle(handleThreatMap));
router.get('/api/stream/telemetry', handleTelemetryStream); // WebSocket route

// 404
router.all('*', () => createResponse({ error: 'Endpoint not found' }, 404));

export default router;
