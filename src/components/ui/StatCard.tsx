import React from 'react';
import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  subtext?: string;
}

export const StatCard: React.FC<StatCardProps> = ({ label, value, icon: Icon, subtext }) => (
  <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
    <div className="flex items-center gap-3 mb-3">
      <div className="p-2 bg-slate-50 rounded-lg text-slate-500"><Icon className="w-5 h-5" /></div>
      <span className="text-xs font-semibold text-slate-400 uppercase tracking-widest">{label}</span>
    </div>
    <div className="text-2xl font-bold text-slate-900 mb-1 font-display">{value}</div>
    {subtext && <div className="text-xs text-slate-500">{subtext}</div>}
  </div>
);
