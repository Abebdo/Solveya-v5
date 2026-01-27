import React from 'react';
import { Shield, Globe2, Fingerprint, ChevronDown } from 'lucide-react';
import { NormalizedResponse } from '../types';
import { Badge } from './ui/Badge';

interface ResultViewProps {
  data: NormalizedResponse;
  onReset: () => void;
}

export const ResultView: React.FC<ResultViewProps> = ({ data, onReset }) => {
    const scoreColor = data.final.score > 80 ? "text-rose-500" : data.final.score > 40 ? "text-amber-500" : "text-emerald-500";
    // Using theme colors for the gauge
    const gaugeStroke = data.final.score > 80 ? "#F43F5E" : data.final.score > 40 ? "#F59E0B" : "#10B981";

    return (
        <div className="animate-in fade-in slide-in-from-bottom-8 duration-700">
            <div className="mb-8 flex items-center gap-2 cursor-pointer text-slate-400 hover:text-brand transition-colors" onClick={onReset}>
                <ChevronDown className="w-4 h-4 rotate-90" />
                <span className="text-sm font-medium">Start New Analysis</span>
            </div>

            {/* Header Score Card */}
            <div className="bg-white rounded-3xl p-8 border border-slate-100 shadow-xl shadow-slate-200/50 mb-8 grid grid-cols-1 md:grid-cols-3 gap-8 items-center relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-slate-50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 opacity-50 pointer-events-none"></div>

                <div className="col-span-1 text-center md:text-left relative z-10">
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Safety Verdict</div>
                    <div className={`text-5xl font-display font-bold ${scoreColor} mb-2`}>{data.final.verdict.toUpperCase()}</div>
                    <p className="text-slate-500 leading-relaxed text-sm">{data.threat_intel.defense?.reason || "Analysis complete."}</p>
                </div>

                <div className="col-span-1 flex justify-center relative z-10">
                    <div className="relative w-40 h-40 flex items-center justify-center">
                        <svg className="w-full h-full transform -rotate-90">
                            <circle cx="80" cy="80" r="70" fill="none" stroke="#F1F5F9" strokeWidth="12" />
                            <circle cx="80" cy="80" r="70" fill="none" stroke={gaugeStroke} strokeWidth="12" strokeDasharray="440" strokeDashoffset={440 - (440 * data.final.score) / 100} className="transition-all duration-1000 ease-out" strokeLinecap="round" />
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center">
                            <span className="text-4xl font-bold text-slate-900">{data.final.score}</span>
                            <span className="text-xs font-bold text-slate-400 uppercase">Risk</span>
                        </div>
                    </div>
                </div>

                <div className="col-span-1 space-y-4 relative z-10">
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                        <div className="flex justify-between text-sm mb-1">
                            <span className="font-semibold text-slate-700">Confidence</span>
                            <span className="text-slate-500">{(data.threat_intel.campaign?.confidence || 0.85 * 100).toFixed(0)}%</span>
                        </div>
                        <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                            <div className="h-full bg-slate-800 rounded-full" style={{ width: `${(data.threat_intel.campaign?.confidence || 0.85) * 100}%` }} />
                        </div>
                    </div>
                    {data.threat_intel.defense?.action && (
                        <div className="flex items-center gap-3 p-4 rounded-xl bg-brand-light/50 border border-brand-light">
                             <Shield className="w-5 h-5 text-brand" />
                             <div>
                                 <div className="text-xs font-bold text-brand-dark uppercase">Recommended Action</div>
                                 <div className="text-sm font-medium text-brand-dark">{data.threat_intel.defense.action}</div>
                             </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Detailed Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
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

                <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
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
