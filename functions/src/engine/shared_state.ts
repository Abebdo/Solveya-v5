
// Cloudflare Workers reuse global scope across requests in the same isolate.
// This serves as a "hot" cache for stats.

export interface SharedState {
  uptimeStart: number;
  packetsEmitted: number;
  aiCallsSaved: number;
  lastSeenIOCs: string[];
  globalTrend: "STABLE" | "ELEVATED" | "CRITICAL";
}

const state: SharedState = {
  uptimeStart: Date.now(),
  packetsEmitted: 0,
  aiCallsSaved: 0,
  lastSeenIOCs: [],
  globalTrend: "STABLE"
};

export const SharedIntelligence = {
  incrementPackets: () => { state.packetsEmitted++; },
  incrementSavedCalls: () => { state.aiCallsSaved++; },
  addIOC: (ioc: string) => {
    state.lastSeenIOCs.unshift(ioc);
    if (state.lastSeenIOCs.length > 5) state.lastSeenIOCs.pop();
  },
  getStats: () => ({ ...state }),
  setTrend: (trend: SharedState['globalTrend']) => { state.globalTrend = trend; }
};
