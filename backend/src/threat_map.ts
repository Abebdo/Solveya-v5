import { createResponse } from './utils/cors';

function randomGeo() {
  // Generate semi-realistic coordinates (focusing on major tech hubs roughly or random)
  return {
    lat: (Math.random() * 160 - 80).toFixed(4),
    lon: (Math.random() * 360 - 180).toFixed(4)
  };
}

export async function handleThreatMap(request: Request) {
  // Generates simulated live threat telemetry
  const attackTypes = [
      "SQL Injection", "DDoS Volumetric", "XSS Payload", 
      "Brute Force SSH", "Ransomware Beacon", "IoT Botnet Join"
  ];
  
  const points = [];
  const count = 15 + Math.floor(Math.random() * 10); // 15-25 points

  for(let i=0; i<count; i++) {
      const severity = Math.floor(Math.random() * 5) + 1; // 1-5
      points.push({
          id: `evt-${Date.now()}-${Math.floor(Math.random()*10000)}`,
          location: randomGeo(),
          threat_type: attackTypes[Math.floor(Math.random() * attackTypes.length)],
          severity: severity, // 1 (Low) to 5 (Critical)
          timestamp: new Date().toISOString(),
          source_ip: `${Math.floor(Math.random()*255)}.${Math.floor(Math.random()*255)}.XXX.XXX`
      });
  }

  // Global stats simulation
  const stats = {
      global_alert_level: "ELEVATED",
      active_threats_24h: 14205,
      nodes_online: 8942
  };

  return createResponse({ points, stats });
}