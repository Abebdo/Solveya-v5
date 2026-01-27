import React, { useState } from 'react';
import { Layout } from './components/Layout';
import { Analyzer } from './components/Analyzer';
import { ResultView } from './components/ResultView';
import { LiveDataProvider } from './contexts/LiveDefenseContext';
import { NormalizedResponse } from './types';
import { Activity, Cpu, Lock, Globe2, Coffee, Server, Heart } from 'lucide-react';

// --- LANDING SECTIONS ---
const FeatureGrid = () => (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-24">
        {[
            { icon: Cpu, title: "Neural Analysis", desc: "Multi-vector AI scanning powered by distributed intelligence agents." },
            { icon: Lock, title: "Zero Trust", desc: "Every request is verified. No implicit trust for any entity." },
            { icon: Globe2, title: "Global Defense", desc: "Real-time threat telemetry sharing across 150+ regions." }
        ].map((f, i) => (
            <div key={i} className="text-center p-6 hover:-translate-y-2 transition-transform duration-500">
                <div className="w-12 h-12 mx-auto bg-brand-light rounded-2xl flex items-center justify-center text-brand mb-4 shadow-glow">
                    <f.icon className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-slate-900 mb-2 font-display">{f.title}</h3>
                <p className="text-slate-500 leading-relaxed text-sm">{f.desc}</p>
            </div>
        ))}
    </div>
);

const SupportSection = () => (
    <section className="bg-slate-900 rounded-[3rem] p-12 md:p-24 text-center relative overflow-hidden shadow-2xl">
        {/* Glow Effects */}
        <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_top_right,#1e293b,transparent)] pointer-events-none" />
        <div className="absolute bottom-0 right-0 w-96 h-96 bg-brand-dark/20 blur-[100px] rounded-full pointer-events-none" />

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
                    <a key={i} href="#" className={`group relative p-8 rounded-2xl text-left transition-all duration-300 ${tier.popular ? 'bg-white text-slate-900 shadow-2xl scale-105 z-10' : 'bg-slate-800 text-white hover:bg-slate-700'}`}>
                        {tier.popular && <div className="absolute top-0 right-0 bg-brand text-white text-[10px] font-bold px-3 py-1 rounded-bl-xl rounded-tr-xl">MOST POPULAR</div>}
                        <tier.icon className={`w-8 h-8 mb-6 ${tier.popular ? 'text-brand' : 'text-slate-400 group-hover:text-white'}`} />
                        <div className="text-3xl font-bold mb-1 font-display">{tier.price}</div>
                        <div className={`font-bold uppercase tracking-wider text-sm mb-4 ${tier.popular ? 'text-slate-500' : 'text-slate-400'}`}>{tier.name}</div>
                        <p className={`text-sm ${tier.popular ? 'text-slate-600' : 'text-slate-400'}`}>{tier.desc}</p>
                    </a>
                ))}
            </div>
        </div>
    </section>
);

const App = () => {
  const [analysisResult, setAnalysisResult] = useState<NormalizedResponse | null>(null);

  return (
    <LiveDataProvider>
      <Layout>
        {/* Background Gradients */}
        <div className="fixed inset-0 z-[-1] overflow-hidden pointer-events-none">
            <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-brand-light/30 rounded-full blur-[120px] animate-blob" />
            <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-purple-100/30 rounded-full blur-[120px] animate-blob animation-delay-2000" />
            <div className="absolute top-[20%] left-[20%] w-[40%] h-[40%] bg-blue-50/50 rounded-full blur-[100px] animate-blob animation-delay-4000" />
        </div>

        {/* Hero Section */}
        <div className={`transition-all duration-700 ease-in-out ${analysisResult ? 'opacity-0 h-0 overflow-hidden scale-95' : 'opacity-100 scale-100'}`}>
            <div className="text-center mb-16 pt-12">
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-slate-100 text-brand-dark text-xs font-bold uppercase tracking-widest mb-8 shadow-sm">
                    <Activity className="w-4 h-4" /> Live Defense Grid Active
                </div>
                <h1 className="text-5xl md:text-7xl font-display font-bold text-slate-900 mb-6 leading-tight tracking-tight">
                    Secure the <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand to-accent-purple">Signal.</span>
                </h1>
                <p className="text-xl text-slate-500 max-w-2xl mx-auto leading-relaxed font-light">
                    The universal intelligence engine. Analyze messages, URLs, binaries, and entities instantly with distributed AI.
                </p>
            </div>

            <Analyzer onResult={setAnalysisResult} />

            <div className="mt-32">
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
      </Layout>
    </LiveDataProvider>
  );
};

export default App;
