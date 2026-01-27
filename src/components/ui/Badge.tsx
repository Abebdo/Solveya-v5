import React from 'react';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'neutral'|'success'|'warning'|'danger'|'brand';
}

export const Badge: React.FC<BadgeProps> = ({ children, variant = 'neutral' }) => {
  const styles = {
    neutral: "bg-slate-100 text-slate-600 border-slate-200",
    success: "bg-emerald-50 text-emerald-700 border-emerald-200",
    warning: "bg-amber-50 text-amber-700 border-amber-200",
    danger: "bg-rose-50 text-rose-700 border-rose-200",
    brand: "bg-brand-light text-brand-dark border-brand-light" // Updated to use theme
  };

  return (
    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${styles[variant]} uppercase tracking-wider`}>
      {children}
    </span>
  );
};
