
import { SharedIntelligence } from './shared_state';

export interface DDCNode {
  region: string;
  health: 'ACTIVE' | 'DEGRADED' | 'OFFLINE';
  load: number;
  threat_level: 'LOW' | 'MED' | 'HIGH';
}

const mockNetwork: DDCNode[] = [
    { region: 'US-E', health: 'ACTIVE', load: 42, threat_level: 'LOW' },
    { region: 'US-W', health: 'ACTIVE', load: 35, threat_level: 'LOW' },
    { region: 'EU', health: 'ACTIVE', load: 68, threat_level: 'MED' },
    { region: 'ASIA', health: 'DEGRADED', load: 91, threat_level: 'HIGH' },
    { region: 'ME', health: 'ACTIVE', load: 25, threat_level: 'LOW' }
];

export const DDC = {
  syncIOC: (ioc: string, sourceRegion: string) => {
    SharedIntelligence.addIOC(ioc);
    // In a real system, this would broadcast to other durable objects or KV
  },
  
  syncDecision: (decision: any, region: string) => {
    // Distributed Consensus Logic (RAFT-like stub)
  },

  getNetworkStatus: (): DDCNode[] => {
    // Simulate live network fluctuations
    return mockNetwork.map(n => ({
        ...n,
        load: Math.min(100, Math.max(0, n.load + (Math.random() * 10 - 5))),
        health: n.load > 90 ? 'DEGRADED' : (Math.random() > 0.98 ? 'OFFLINE' : 'ACTIVE')
    }));
  }
};
