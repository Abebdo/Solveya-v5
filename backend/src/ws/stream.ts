
import { createResponse } from '../utils/cors';
import { generateDefensePlan } from '../engine/defense';
import { agents } from '../engine/agents';
import { checkThrottling } from '../utils/rate_limit';
import { SharedIntelligence } from '../engine/shared_state';
import { validateZeroTrust } from '../utils/zero_trust'; 
import { evaluateRequest } from '../security/ztp'; 
import { DDC } from '../engine/ddc';

// Fix for Cloudflare Workers Types
declare class WebSocketPair {
  0: any;
  1: any;
}

interface CloudflareWebSocket {
  accept(): void;
  send(data: string): void;
  close(code?: number, reason?: string): void;
  addEventListener(event: string, callback: (event: any) => void): void;
  readyState: number;
  OPEN: number;
}

export async function handleTelemetryStream(request: Request, env: any) {
  const upgradeHeader = request.headers.get('Upgrade');
  if (!upgradeHeader || upgradeHeader !== 'websocket') {
    return createResponse({ error: 'Expected Upgrade: websocket' }, 426);
  }

  // ZTP Handshake
  const ztp = await evaluateRequest(request, env);
  if (!ztp.allow) {
      return createResponse({ error: "ZTP Handshake Failed", decision: ztp }, 403);
  }

  // CF Access
  const zt = await validateZeroTrust(request, env);
  if (!zt.authorized && env.ZERO_TRUST_ENFORCE_WS !== 'false') {
      return createResponse({ error: 'Zero Trust Authorization Failed' }, 403);
  }

  const limit = await checkThrottling(request, env, 'ws_connect');
  if (!limit.allowed) {
     return new Response("Connection rate limit exceeded", { status: 429 });
  }

  const webSocketPair = new WebSocketPair();
  const [client, server] = Object.values(webSocketPair) as [any, CloudflareWebSocket];

  server.accept();

  // Safe Send Wrapper
  const safeSend = (ws: CloudflareWebSocket, data: string) => {
      try {
          if (ws.readyState === ws.OPEN) {
              ws.send(data);
          }
      } catch (e) {
          // Socket likely closed, ignore to prevent worker crash
      }
  };

  // Send ZTP Confirmation
  safeSend(server, JSON.stringify({
      type: 'ztp_handshake',
      timestamp: Date.now(),
      data: {
          status: 'AUTHORIZED',
          fingerprint: ztp.fingerprint_id,
          score: ztp.score
      }
  }));

  let lastPong = Date.now();
  
  const heartbeatInterval = setInterval(() => {
     if(server.readyState === server.OPEN) {
         if (Date.now() - lastPong > 35000) { 
             server.close(1000, "Heartbeat timeout");
             clearInterval(heartbeatInterval);
             return;
         }

         const stats = SharedIntelligence.getStats();
         const network = DDC.getNetworkStatus();

         safeSend(server, JSON.stringify({ 
             type: 'heartbeat', 
             timestamp: Date.now(), 
             data: { 
                 status: 'ONLINE', 
                 nodes: 8942 + Math.floor(Math.random() * 50), 
                 latency: '12ms',
                 packets: stats.packetsEmitted,
                 saved: stats.aiCallsSaved,
                 regions: network
             }
         }));
     } else {
         clearInterval(heartbeatInterval);
     }
  }, 4000);

  let lastThreatTime = 0;
  
  const streamInterval = setInterval(() => {
      if(server.readyState !== server.OPEN) {
          clearInterval(streamInterval);
          return;
      }

      const types = ['threat', 'decision', 'campaign', 'agent_activity'];
      let type = types[Math.floor(Math.random() * types.length)];
      
      if (type === 'threat') {
          if (Date.now() - lastThreatTime < 500) {
              type = 'agent_activity';
          } else {
              lastThreatTime = Date.now();
          }
      }
      
      let payload: any = {};
      
      // ... Payload Generation (Same as before) ...
      if (type === 'threat') {
          const vectors = ['SQL Injection', 'XSS', 'Brute Force', 'Beacon', 'Botnet'];
          const vec = vectors[Math.floor(Math.random()*vectors.length)];
          SharedIntelligence.addIOC(vec);
          payload = {
              ip: `${Math.floor(Math.random()*255)}.${Math.floor(Math.random()*255)}.X.X`,
              vec: vec,
              sev: Math.random() > 0.7 ? 'HIGH' : 'MED',
              node: `N-${Math.floor(Math.random()*9000)}`,
              region: Math.random() > 0.5 ? 'US-E' : 'EU'
          };
      } else if (type === 'decision') {
          const defense = generateDefensePlan(
              Math.random() > 0.6 ? 'danger' : 'warning', 
              Math.floor(Math.random() * 40) + 50, 
              { score: Math.random() * 100 }, 
              { confidence: Math.random(), id: "Sim-Cmp" }, 
              { hashes: [], ips: [] }, 
              { entropy: Math.random() * 8 }
          );
          payload = defense;
      } else if (type === 'campaign') {
          const campaigns = ['Lazarus-A', 'CozyBear-C', 'Emotet-Resurgence', 'Unk-Actor'];
          payload = {
              id: campaigns[Math.floor(Math.random()*campaigns.length)],
              conf: (Math.random() * 0.4 + 0.6).toFixed(2),
              act: 'Corr Update'
          };
      } else if (type === 'agent_activity') {
          const agentKeys = Object.keys(agents);
          const randomAgent = agentKeys[Math.floor(Math.random() * agentKeys.length)];
          const actions = ["Scan", "Logic", "Trace", "Entropy", "Heuristic"];
          payload = {
              agent: randomAgent,
              action: actions[Math.floor(Math.random() * actions.length)],
              cpu: Math.floor(Math.random() * 50) + "ms"
          };
      }

      SharedIntelligence.incrementPackets();
      safeSend(server, JSON.stringify({
          type,
          ts: Date.now(),
          data: payload
      }));

  }, 2000);

  server.addEventListener('message', (event) => {
      try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'pong') lastPong = Date.now();
      } catch(e) {}
  });

  server.addEventListener('close', () => {
      clearInterval(heartbeatInterval);
      clearInterval(streamInterval);
  });

  return new Response(null, {
    status: 101,
    webSocket: client,
  } as any);
}
