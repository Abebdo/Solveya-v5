import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { getSecurityHeaders } from '../utils/security';
import { API_BASE } from '../config';

export interface LiveEvent {
  type: string;
  timestamp: number;
  data: any;
}

interface LiveContextType {
  events: LiveEvent[];
  status: 'connecting' | 'connected' | 'offline';
  stats: { packetCount: number; lastLatency: string };
}

const LiveEventContext = createContext<LiveContextType>({
  events: [],
  status: 'connecting',
  stats: { packetCount: 0, lastLatency: '0ms' }
});

export const useLiveDefense = () => useContext(LiveEventContext);

export const LiveDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [status, setStatus] = useState<'connecting' | 'connected' | 'offline'>('connecting');
  const [stats, setStats] = useState({ packetCount: 0, lastLatency: '0ms' });
  const eventBufferRef = useRef<LiveEvent[]>([]);

  useEffect(() => {
    let ws: WebSocket | null = null;
    let flushInterval: any = setInterval(() => {
        if (eventBufferRef.current.length > 0) {
            setEvents(prev => [...eventBufferRef.current, ...prev].slice(0, 10));
            eventBufferRef.current = [];
        }
    }, 500);

    const connect = async () => {
      let wsUrl = `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/api/stream/telemetry`;

      if (API_BASE) {
          const isSecure = API_BASE.startsWith('https');
          const host = API_BASE.replace(/^https?:\/\//, '');
          wsUrl = `${isSecure ? 'wss' : 'ws'}://${host}/api/stream/telemetry`;
      }

      try {
        ws = new WebSocket(wsUrl);
        ws.onopen = async () => {
            setStatus('connected');
            const headers = await getSecurityHeaders();
            ws?.send(JSON.stringify({ type: 'handshake', headers }));
        };
        ws.onmessage = (evt) => {
           try {
             const pkt = JSON.parse(evt.data);
             if (pkt.type === 'heartbeat') {
                 setStats(prev => ({ ...prev, lastLatency: pkt.data.latency }));
             } else {
                 eventBufferRef.current.unshift({ type: pkt.type, timestamp: pkt.ts || Date.now(), data: pkt.data });
             }
           } catch(e) {}
        };
        ws.onerror = () => setStatus('offline');
        ws.onclose = () => setStatus('offline');
      } catch (e) { setStatus('offline'); }
    };
    connect();
    return () => { ws?.close(); clearInterval(flushInterval); };
  }, []);

  return (
    <LiveEventContext.Provider value={{ events, status, stats }}>
      {children}
    </LiveEventContext.Provider>
  );
};
