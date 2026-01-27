import React, { useState, useEffect, useRef, createContext, useContext } from "react";
import { createRoot } from "react-dom/client";
import { 
  Shield, Activity, Building2, Link as LinkIcon, File, 
  MessageSquare, Search, ArrowRight, CheckCircle, AlertTriangle, 
  X, Loader2, Zap, Globe2, Server, Lock, Cpu, Heart, 
  Coffee, BarChart3, Fingerprint, UploadCloud, ChevronDown
} from "lucide-react";

// --- FRONTEND SECURITY UTILS (Preserved) ---
const generateBrowserFingerprint = async () => {
    const ua = navigator.userAgent;
    const lang = navigator.language;
    const raw = `${ua}|${lang}`; 
    const encoder = new TextEncoder();
    const data = encoder.encode(raw);
    const hash = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('').substring(0, 32);
};

const CLIENT_SECRET = "SOLVEYA_CLIENT_V1_PUBLIC"; 
const signPayload = async (fingerprint: string, timestamp: string) => {
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
        'raw', encoder.encode(CLIENT_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
    );
    const payload = `${fingerprint}.${timestamp}`;
    const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
    return Array.from(new Uint8Array(signature)).map(b => b.toString(16).padStart(2, '0')).join('');
};

const getSecurityHeaders = async () => {
    const fp = await generateBrowserFingerprint();
    const ts = Date.now().toString();
    const sig = await signPayload(fp, ts);
    const nonce = Math.random().toString(36).substring(2);
    return {
        'X-SOLVEYA-SESSION': 'client-session-v1',
        'X-SOLVEYA-FP': fp,
        'X-SOLVEYA-TS': ts,
        'X-SOLVEYA-SIGN': sig,
        'X-SOLVEYA-NONCE': nonce
    };
};

// --- TYPES (Preserved & Adapted) ---
interface ThreatIntel {
  geo: { country: string; risk_level: string; city?: string };
  infrastructure: { provider?: string; dns_age_days?: number; entropy?: string; ssl_valid?: boolean };
  behavior: { chain_length?: number; anomalies?: string[]; redirects?: any[]; };
  cluster: { id: string; confidence: number; intent?: string; };
  correlation?: { score: number; linked_vectors: string[]; };
  ioc?: { domains: string[]; ips: string[]; hashes: string[]; };
  mitre?: { tactics: string[]; };
  campaign?: { id: string; confidence: number; };
  defense?: { action: string; confidence: number; reason: string; recommended_steps: string[]; };
}

interface NormalizedResponse {
  success: boolean;
  isSafeMode: boolean;
  metadata: any;
  threat_intel: ThreatIntel;
  final: { score: number; verdict: "safe" | "warning" | "danger"; };
}

interface LiveEvent { type: string; timestamp: number; data: any; }
interface LiveContextType {
  events: LiveEvent[];
  status: 'connecting' | 'connected' | 'offline';
  stats: { packetCount: number; lastLatency: string };
}

const LiveEventContext = createContext<LiveContextType>({ events: [], status: 'connecting', stats: { packetCount: 0, lastLatency: '0ms' } });

// --- LIVE DATA PROVIDER (Backend Connection) ---
const LiveDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [status, setStatus] = useState<'connecting' | 'connected' | 'offline'>('connecting');
  const [stats, setStats] = useState({ packetCount: 0, lastLatency: '0ms' });
  const eventBufferRef = useRef<LiveEvent[]>([]);

  useEffect(() => {
    let ws: WebSocket | null = null;
    let flushInterval: any = setInterval(() => {
        if (eventBufferRef.current.length > 0) {
            setEvents(prev => [...eventBufferRef.current, ...prev].slice(0, 10)); // Keep fewer events for lighter UI
            eventBufferRef.current = [];
        }
    }, 500);

    const connect = async () => {
      const url = `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/api/stream/telemetry`;
      try {
        ws = new WebSocket(url);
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

  return <LiveEventContext.Provider value={{ events, status, stats }}>{children}</LiveEventContext.Provider>;
};

// --- UI COMPONENTS ---

const Badge: React.FC<{ children: React.ReactNode, variant?: 'neutral'|'success'|'warning'|'danger'|'brand' }> = ({ children, variant = 'neutral' }) => {
  const styles = {
    neutral: "bg-slate-100 text-slate-600 border-slate-200",
    success: "bg-emerald-50 text-emerald-700 border-emerald-200",
    warning: "bg-amber-50 text-amber-700 border-amber-200",
    danger: "bg-rose-50 text-rose-700 border-rose-200",
    brand: "bg-blue-50 text-blue-700 border-blue-200"
  };
  return (
    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${styles[variant]} uppercase tracking-wider`}>
      {children}
    </span>
  );
};

const StatCard = ({ label, value, icon: Icon, subtext }: any) => (
  <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
    <div className="flex items-center gap-3 mb-3">
      <div className="p-2 bg-slate-50 rounded-lg text-slate-500"><Icon className="w-5 h-5" /></div>
      <span className="text-xs font-semibold text-slate-400 uppercase tracking-widest">{label}</span>
    </div>
    <div className="text-2xl font-bold text-slate-900 mb-1 font-display">{value}</div>
    {subtext && <div className="text-xs text-slate-500">{subtext}</div>}
  </div>
);

const SectionHeading = ({ title, subtitle, center = false }: any) => (
  <div className={`mb-12 ${center ? 'text-center' : ''}`}>
    <h2 className="text-3xl md:text-4xl font-display font-bold text-slate-900 mb-4">{title}</h2>
    <p className="text-lg text-slate-500 max-w-2xl mx-auto leading-relaxed">{subtitle}</p>
  </div>
);

// --- UNIVERSAL ANALYZER COMPONENT ---

const Analyzer = ({ onResult }: { onResult: (res: NormalizedResponse) => void }) => {
  const [mode, setMode] = useState<'message' | 'url' | 'file' | 'company'>('message');
  const [input, setInput] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);

  // Auto-detection logic for smarter UX
  useEffect(() => {
    if (input.startsWith('http') || input.includes('www.')) setMode('url');
    else if (input.length > 50) setMode('message');
  }, [input]);

  const handleAnalyze = async () => {
    setLoading(true);
    try {
        const headers = await getSecurityHeaders();
        let endpoint = '/api/analyze/message';
        let body: any = {};

        if (mode === 'url') { 
            endpoint = '/api/analyze/url'; 
            body = { url: input }; 
        } else if (mode === 'file') {
            if (!file) throw new Error("No file selected");
            endpoint = '/api/analyze/file';
            const formData = new FormData();
            formData.append('file', file);
            const res = await fetch(endpoint, { method: 'POST', headers: { ...headers }, body: formData });
            const data = await res.json();
            onResult(data);
            setLoading(false);
            return;
        } else if (mode === 'company') { 
            endpoint = '/api/intel/company'; 
            body = { name: input, domain: input.includes('.') ? input : '' }; 
        } else { 
            body = { text: input }; 
        }

        const res = await fetch(endpoint, { method: 'POST', body: JSON.stringify(body), headers: { ...headers, 'Content-Type': 'application/json' }});
        if (!res.ok) throw await res.json();
        const data = await res.json();
        onResult(data);
    } catch (e) {
        console.error(e);
        // Handle error visually if needed
    } finally {
        setLoading(false);
    }
  };

  const modes = [
    { id: 'message', icon: MessageSquare, label: 'Message' },
    { id: 'url', icon: LinkIcon, label: 'URL' },
    { id: 'file', icon: File, label: 'File' },
    { id: 'company', icon: Building2, label: 'Entity' },
  ];

  return (
    <div className="bg-white rounded-3xl shadow-2xl shadow-blue-900/5 border border-slate-100 overflow-hidden max-w-3xl w-full mx-auto relative z-20">
      {/* Mode Switcher */}
      <div className="flex border-b border-slate-100">
        {modes.map((m) => (
          <button 
            key={m.id}
            onClick={() => { setMode(m.id as any); setInput(''); setFile(null); }}
            className={`flex-1 py-4 flex items-center justify-center gap-2 text-sm font-medium transition-all ${mode === m.id ? 'bg-slate-50 text-blue-600 border-b-2 border-blue-600' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-50/50'}`}
          >
            <m.icon className="w-4 h-4" />
            <span className="hidden sm:inline">{m.label}</span>
          </button>
        ))}
      </div>

      {/* Input Area */}
      <div className="p-8">
        {mode === 'file' ? (
            <div className="border-2 border-dashed border-slate-200 rounded-2xl p-10 flex flex-col items-center justify-center text-center cursor-pointer hover:border-blue-400 hover:bg-blue-50/30 transition-all group relative">
                <input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} className="absolute inset-0 opacity-0 cursor-pointer" />
                <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                    <UploadCloud className="w-8 h-8 text-blue-600" />
                </div>
                <h3 className="text-lg font-semibold text-slate-900">{file ? file.name : "Click to Upload Binary"}</h3>
                <p className="text-sm text-slate-500 mt-2">{file ? `${(file.size / 1024).toFixed(2)} KB selected` : "Support for Executables, PDF, Scripts (Max 10MB)"}</p>
            </div>
        ) : (
            <div className="relative">
                <textarea 
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={mode === 'url' ? "Paste suspicious link here..." : mode === 'company' ? "Enter company name or domain..." : "Paste message content for deep analysis..."}
                    className="w-full h-32 bg-slate-50 rounded-xl p-5 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-100 resize-none font-medium transition-all"
                />
            </div>
        )}

        {/* Action Bar */}
        <div className="mt-6 flex items-center justify-between">
            <div className="flex items-center gap-4 text-xs font-medium text-slate-400">
                <span className="flex items-center gap-1"><CheckCircle className="w-3 h-3 text-emerald-500" /> Private</span>
                <span className="flex items-center gap-1"><CheckCircle className="w-3 h-3 text-emerald-500" /> Encrypted</span>
            </div>
            <button 
                onClick={handleAnalyze} 
                disabled={loading || (!input && !file)}
                className="bg-slate-900 hover:bg-blue-600 text-white px-8 py-3 rounded-xl font-bold transition-all shadow-lg hover:shadow-blue-500/20 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed transform active:scale-95"
            >
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Zap className="w-5 h-5 fill-current" />}
                {loading ? "Analyzing..." : "Analyze Now"}
            </button>
        </div>
      </div>
    </div>
  );
};

// --- RESULTS DISPLAY ---

const ResultView = ({ data, onReset }: { data: NormalizedResponse, onReset: () => void }) => {
    const scoreColor = data.final.score > 80 ? "text-rose-500" : data.final.score > 40 ? "text-amber-500" : "text-emerald-500";
    const gaugeColor = data.final.score > 80 ? "bg-rose-500" : data.final.score > 40 ? "bg-amber-500" : "bg-emerald-500";
    
    return (
        <div className="animate-in fade-in slide-in-from-bottom-8 duration-700">
            <div className="mb-8 flex items-center gap-2 cursor-pointer text-slate-400 hover:text-blue-600 transition-colors" onClick={onReset}>
                <ChevronDown className="w-4 h-4 rotate-90" />
                <span className="text-sm font-medium">Start New Analysis</span>
            </div>

            {/* Header Score Card */}
            <div className="bg-white rounded-3xl p-8 border border-slate-100 shadow-xl shadow-slate-200/50 mb-8 grid grid-cols-1 md:grid-cols-3 gap-8 items-center">
                <div className="col-span-1 text-center md:text-left">
                    <div className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-2">Safety Verdict</div>
                    <div className={`text-5xl font-display font-bold ${scoreColor} mb-2`}>{data.final.verdict.toUpperCase()}</div>
                    <p className="text-slate-500 leading-relaxed">{data.threat_intel.defense?.reason || "Analysis complete."}</p>
                </div>
                
                <div className="col-span-1 flex justify-center">
                    <div className="relative w-40 h-40 flex items-center justify-center">
                        <svg className="w-full h-full transform -rotate-90">
                            <circle cx="80" cy="80" r="70" fill="none" stroke="#F1F5F9" strokeWidth="12" />
                            <circle cx="80" cy="80" r="70" fill="none" stroke="currentColor" strokeWidth="12" strokeDasharray="440" strokeDashoffset={440 - (440 * data.final.score) / 100} className={`${scoreColor} transition-all duration-1000 ease-out`} strokeLinecap="round" />
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center">
                            <span className="text-4xl font-bold text-slate-900">{data.final.score}</span>
                            <span className="text-xs font-bold text-slate-400 uppercase">Risk</span>
                        </div>
                    </div>
                </div>

                <div className="col-span-1 space-y-4">
                    <div className="bg-slate-50 p-4 rounded-xl">
                        <div className="flex justify-between text-sm mb-1">
                            <span className="font-semibold text-slate-700">Confidence</span>
                            <span className="text-slate-500">{(data.threat_intel.campaign?.confidence || 0.85 * 100).toFixed(0)}%</span>
                        </div>
                        <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                            <div className="h-full bg-slate-800 rounded-full" style={{ width: `${(data.threat_intel.campaign?.confidence || 0.85) * 100}%` }} />
                        </div>
                    </div>
                    {data.threat_intel.defense?.action && (
                        <div className="flex items-center gap-3 p-4 rounded-xl bg-blue-50 border border-blue-100">
                             <Shield className="w-5 h-5 text-blue-600" />
                             <div>
                                 <div className="text-xs font-bold text-blue-800 uppercase">Recommended Action</div>
                                 <div className="text-sm font-medium text-blue-900">{data.threat_intel.defense.action}</div>
                             </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Detailed Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
                    <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
                        <Globe2 className="w-5 h-5 text-slate-400" /> Origin Analysis
                    </h3>
                    <div className="space-y-3">
                        <div className="flex justify-between border-b border-slate-50 pb-2">
                            <span className="text-slate-500">Geo-Location</span>
                            <span className="font-medium text-slate-900">{data.threat_intel.geo.country} {data.threat_intel.geo.city ? `(${data.threat_intel.geo.city})` : ''}</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-50 pb-2">
                            <span className="text-slate-500">Provider</span>
                            <span className="font-medium text-slate-900">{data.threat_intel.infrastructure.provider || 'Unknown'}</span>
                        </div>
                        <div className="flex justify-between pt-1">
                             <span className="text-slate-500">Risk Level</span>
                             <Badge variant={data.threat_intel.geo.risk_level === 'HIGH' ? 'danger' : 'success'}>{data.threat_intel.geo.risk_level}</Badge>
                        </div>
                    </div>
                </div>

                <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
                    <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
                        <Fingerprint className="w-5 h-5 text-slate-400" /> Indicators of Compromise
                    </h3>
                    <div className="flex flex-wrap gap-2">
                        {data.threat_intel.ioc?.domains.map((d, i) => <Badge key={i} variant="neutral">{d}</Badge>)}
                        {data.threat_intel.ioc?.ips.map((ip, i) => <Badge key={i} variant="neutral">{ip}</Badge>)}
                        {(!data.threat_intel.ioc?.domains.length && !data.threat_intel.ioc?.ips.length) && <span className="text-sm text-slate-400 italic">No artifacts detected.</span>}
                    </div>
                    {data.threat_intel.cluster.id !== "Unattributed" && (
                         <div className="mt-4 p-3 bg-amber-50 border border-amber-100 rounded-lg text-amber-900 text-sm">
                             <strong>Campaign Match:</strong> {data.threat_intel.cluster.id}
                         </div>
                    )}
                </div>
            </div>
        </div>
    );
};

// --- LANDING SECTIONS ---

const FeatureGrid = () => (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-24">
        {[
            { icon: Cpu, title: "Neural Analysis", desc: "Multi-vector AI scanning powered by distributed intelligence agents." },
            { icon: Lock, title: "Zero Trust", desc: "Every request is verified. No implicit trust for any entity." },
            { icon: Globe2, title: "Global Defense", desc: "Real-time threat telemetry sharing across 150+ regions." }
        ].map((f, i) => (
            <div key={i} className="text-center p-6">
                <div className="w-12 h-12 mx-auto bg-blue-50 rounded-2xl flex items-center justify-center text-blue-600 mb-4">
                    <f.icon className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-slate-900 mb-2">{f.title}</h3>
                <p className="text-slate-500 leading-relaxed">{f.desc}</p>
            </div>
        ))}
    </div>
);

const SupportSection = () => (
    <section className="bg-slate-900 rounded-[3rem] p-12 md:p-24 text-center relative overflow-hidden">
        {/* Glow Effects */}
        <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_top_right,#1e293b,transparent)] pointer-events-none" />
        <div className="absolute bottom-0 right-0 w-96 h-96 bg-blue-500/20 blur-[100px] rounded-full pointer-events-none" />

        <div className="relative z-10 max-w-4xl mx-auto">
            <h2 className="text-3xl md:text-5xl font-display font-bold text-white mb-6">Support Open Intelligence</h2>
            <p className="text-slate-400 text-lg mb-12 max-w-2xl mx-auto">
                Solveya is an autonomous project dedicated to making digital safety accessible. Your contributions fuel our neural networks.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[
                    { icon: Coffee, price: "$5", name: "Fuel", desc: "Buy the devs a coffee." },
                    { icon: Server, price: "$15", name: "Node", desc: "Sponsor server costs.", popular: true },
                    { icon: Heart, price: "$50+", name: "Core", desc: "Accelerate R&D." }
                ].map((tier, i) => (
                    <a key={i} href="#" className={`group relative p-8 rounded-2xl text-left transition-all ${tier.popular ? 'bg-white text-slate-900 shadow-2xl scale-105 z-10' : 'bg-slate-800 text-white hover:bg-slate-700'}`}>
                        {tier.popular && <div className="absolute top-0 right-0 bg-blue-600 text-white text-[10px] font-bold px-3 py-1 rounded-bl-xl rounded-tr-xl">MOST POPULAR</div>}
                        <tier.icon className={`w-8 h-8 mb-6 ${tier.popular ? 'text-blue-600' : 'text-slate-400 group-hover:text-white'}`} />
                        <div className="text-3xl font-bold mb-1">{tier.price}</div>
                        <div className={`font-bold uppercase tracking-wider text-sm mb-4 ${tier.popular ? 'text-slate-500' : 'text-slate-400'}`}>{tier.name}</div>
                        <p className={`text-sm ${tier.popular ? 'text-slate-600' : 'text-slate-400'}`}>{tier.desc}</p>
                    </a>
                ))}
            </div>
        </div>
    </section>
);

// --- MAIN APP COMPONENT ---

const App = () => {
  const [analysisResult, setAnalysisResult] = useState<NormalizedResponse | null>(null);

  return (
    <LiveDataProvider>
        <div className="min-h-screen bg-[#FAFAFA] text-slate-900 font-body selection:bg-blue-100 selection:text-blue-900">
            
            {/* Navigation */}
            <nav className="fixed top-0 w-full z-50 bg-white/80 backdrop-blur-md border-b border-slate-100">
                <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-slate-900 rounded-lg flex items-center justify-center text-white">
                            <Shield className="w-5 h-5 fill-current" />
                        </div>
                        <span className="font-display font-bold text-xl tracking-tight text-slate-900">SOLVEYA</span>
                    </div>
                    <div className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-500">
                        <a href="#" className="hover:text-slate-900 transition-colors">Engine</a>
                        <a href="#" className="hover:text-slate-900 transition-colors">Network</a>
                        <a href="#" className="hover:text-slate-900 transition-colors">About</a>
                        <button className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-900 rounded-full transition-colors font-semibold">
                            Developer API
                        </button>
                    </div>
                </div>
            </nav>

            <main className="pt-32 pb-24 px-6 max-w-7xl mx-auto">
                
                {/* Hero Section */}
                <div className={`transition-all duration-700 ${analysisResult ? 'opacity-0 h-0 overflow-hidden' : 'opacity-100'}`}>
                    <div className="text-center mb-16">
                        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-50 text-blue-700 text-xs font-bold uppercase tracking-widest mb-8">
                            <Activity className="w-4 h-4" /> Live Defense Grid Active
                        </div>
                        <h1 className="text-5xl md:text-7xl font-display font-bold text-slate-900 mb-6 leading-tight">
                            Secure the <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-cyan-500">Signal.</span>
                        </h1>
                        <p className="text-xl text-slate-500 max-w-2xl mx-auto leading-relaxed">
                            The universal intelligence engine. Analyze messages, URLs, binaries, and entities instantly with distributed AI.
                        </p>
                    </div>

                    <Analyzer onResult={setAnalysisResult} />
                    
                    <div className="mt-24">
                        <FeatureGrid />
                    </div>
                </div>

                {/* Results Section (Reveals on Analysis) */}
                {analysisResult && (
                    <ResultView data={analysisResult} onReset={() => setAnalysisResult(null)} />
                )}

                {/* Support / Footer */}
                <div className="mt-24">
                    <SupportSection />
                </div>

                <footer className="mt-24 text-center border-t border-slate-100 pt-12 pb-12">
                     <div className="flex items-center justify-center gap-2 text-slate-900 font-bold mb-4">
                        <Shield className="w-5 h-5" /> SOLVEYA
                     </div>
                     <p className="text-slate-400 text-sm">© 2024 Distributed Intelligence Defense Grid.</p>
                </footer>

            </main>
        </div>
    </LiveDataProvider>
  );
};

const root = createRoot(document.getElementById("root")!);
root.render(<App />);