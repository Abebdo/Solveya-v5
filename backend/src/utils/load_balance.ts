
import { detectRegion } from './regions';
import { DDC } from '../engine/ddc';

export function selectOptimalRegion(request: Request) {
    const local = detectRegion(request);
    const network = DDC.getNetworkStatus();
    
    const localNode = network.find(n => n.region === local.code);
    
    if (localNode && (localNode.health === 'OFFLINE' || localNode.load > 95)) {
        // Find best fallback (lowest load, active)
        const fallback = network
            .filter(n => n.health === 'ACTIVE')
            .sort((a, b) => a.load - b.load)[0];
            
        if (fallback) {
            return {
                selected: fallback.region,
                latency: '145ms', // Reroute penalty
                rerouted: true,
                reason: "Local Region Degradation"
            };
        }
    }

    return {
        selected: local.code,
        latency: local.latency,
        rerouted: false,
        reason: "Optimal Route"
    };
}
