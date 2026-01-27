import React from 'react';
import { Shield } from 'lucide-react';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-body">
       {/* Navigation */}
       <nav className="fixed top-0 w-full z-50 bg-white/70 backdrop-blur-md border-b border-white/20 shadow-sm transition-all duration-300">
          <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
              <div className="flex items-center gap-3 group cursor-pointer">
                  <div className="w-8 h-8 bg-slate-900 rounded-lg flex items-center justify-center text-white group-hover:bg-brand transition-colors shadow-glow">
                      <Shield className="w-5 h-5 fill-current" />
                  </div>
                  <span className="font-display font-bold text-xl tracking-tight text-slate-900 group-hover:text-brand transition-colors">SOLVEYA</span>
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

      <main className="pt-32 pb-24 px-6 max-w-7xl mx-auto min-h-[calc(100vh-200px)]">
        {children}
      </main>

      <footer className="mt-24 text-center border-t border-slate-200 pt-12 pb-12 bg-white/50 backdrop-blur-sm">
           <div className="flex items-center justify-center gap-2 text-slate-900 font-bold mb-4">
              <Shield className="w-5 h-5" /> SOLVEYA
           </div>
           <p className="text-slate-400 text-sm">© 2024 Distributed Intelligence Defense Grid.</p>
      </footer>
    </div>
  );
};
