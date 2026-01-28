import React, { useState, useEffect, useRef } from 'react';
import {
  MessageSquare, Link as LinkIcon, File, Building2,
  UploadCloud, Zap, CheckCircle, X
} from 'lucide-react';
import { Button } from './ui/Button';
import { getSecurityHeaders } from '../utils/security';
import { NormalizedResponse } from '../types';
import { API_BASE } from '../config';

interface AnalyzerProps {
  onResult: (res: NormalizedResponse) => void;
}

type AnalysisMode = 'message' | 'url' | 'file' | 'company';

export const Analyzer: React.FC<AnalyzerProps> = ({ onResult }) => {
  const [input, setInput] = useState('');
  const [mode, setMode] = useState<AnalysisMode>('message');
  const [file, setFile] = useState<globalThis.File | null>(null);
  const [loading, setLoading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const manualMode = useRef(false);

  // Auto-detection Logic
  useEffect(() => {
    if (manualMode.current) return;

    if (file) {
        setMode('file');
        return;
    }

    const trimmed = input.trim();
    if (trimmed.match(/^(http|https|www\.)/i)) {
        setMode('url');
    } else if (trimmed.length > 0 && !trimmed.includes(' ') && trimmed.includes('.')) {
        // Simple heuristic for domains or files, usually URLs/Domains
        setMode('url');
    } else {
        setMode('message');
    }
  }, [input, file]);

  const handleManualModeChange = (newMode: AnalysisMode) => {
      manualMode.current = true;
      setMode(newMode);
      if (newMode !== 'file') {
          setFile(null);
      }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setFile(e.dataTransfer.files[0]);
    }
  };

  const handleAnalyze = async () => {
    setLoading(true);
    try {
        const headers = await getSecurityHeaders();
        let endpoint = `${API_BASE}/api/analyze-message`;
        let body: any = {};

        if (mode === 'url') {
            endpoint = `${API_BASE}/api/analyze-url`;
            body = { url: input };
        } else if (mode === 'file') {
            if (!file) throw new Error("No file selected");
            endpoint = `${API_BASE}/api/analyze-file`;
            const formData = new FormData();
            formData.append('file', file);
            const res = await fetch(endpoint, { method: 'POST', headers: { ...headers }, body: formData });
            const data = await res.json();
            onResult(data);
            setLoading(false);
            return;
        } else if (mode === 'company') {
            endpoint = `${API_BASE}/api/analyze-company`;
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
        // Ensure error state is handled or bubbled up (for now console log)
    } finally {
        setLoading(false);
    }
  };

  const getModeIcon = () => {
    switch(mode) {
        case 'url': return <LinkIcon className="w-5 h-5 text-brand" />;
        case 'file': return <File className="w-5 h-5 text-brand" />;
        case 'company': return <Building2 className="w-5 h-5 text-brand" />;
        default: return <MessageSquare className="w-5 h-5 text-brand" />;
    }
  };

  const getPlaceholder = () => {
    if (dragActive) return "Drop file to analyze...";
    if (file) return `Selected: ${file.name}`;
    if (mode === 'company') return "Enter company name or domain...";
    if (mode === 'url') return "Paste a URL to scan...";
    return "Paste a message, URL, or drag a file to scan...";
  };

  return (
    <div className="w-full max-w-3xl mx-auto relative z-20">
      <div
        className={`bg-white rounded-[2rem] shadow-float transition-all duration-300 border ${dragActive ? 'border-brand ring-4 ring-brand/10' : 'border-slate-100'}`}
        onDragEnter={handleDrag}
      >
        {/* Input Area */}
        <div className="relative p-6">

            {/* Mode Switcher */}
            <div className="absolute top-6 left-6 flex items-center gap-4">
                 <div className="flex bg-slate-100/80 p-1 rounded-lg">
                    {(['message', 'url', 'file', 'company'] as AnalysisMode[]).map((m) => (
                        <button
                            key={m}
                            onClick={() => handleManualModeChange(m)}
                            className={`p-2 rounded-md transition-all ${mode === m ? 'bg-white shadow-sm text-brand' : 'text-slate-400 hover:text-slate-600'}`}
                            title={m.charAt(0).toUpperCase() + m.slice(1)}
                        >
                            {m === 'message' && <MessageSquare className="w-4 h-4" />}
                            {m === 'url' && <LinkIcon className="w-4 h-4" />}
                            {m === 'file' && <File className="w-4 h-4" />}
                            {m === 'company' && <Building2 className="w-4 h-4" />}
                        </button>
                    ))}
                 </div>

                 <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-slate-50 rounded-lg text-xs font-bold uppercase tracking-wider text-slate-500 border border-slate-100 select-none">
                    {getModeIcon()}
                    <span>{mode === 'file' ? 'File Analysis' : mode === 'url' ? 'URL Scanner' : mode === 'company' ? 'Company Intel' : 'Neural Analysis'}</span>
                 </div>
            </div>

            {/* Clear File Button */}
            {file && (
                <button
                    onClick={() => { setFile(null); setInput(''); }}
                    className="absolute top-6 right-6 p-1.5 hover:bg-slate-100 rounded-full text-slate-400 hover:text-rose-500 transition-colors"
                >
                    <X className="w-4 h-4" />
                </button>
            )}

            {mode === 'file' ? (
                 <div
                    className="w-full h-40 flex flex-col items-center justify-center text-center cursor-pointer pt-12"
                    onClick={() => fileInputRef.current?.click()}
                 >
                    <UploadCloud className="w-10 h-10 text-brand mb-3" />
                    <h3 className="text-lg font-bold text-slate-900">{file.name}</h3>
                    <p className="text-sm text-slate-500">{(file.size / 1024).toFixed(2)} KB ready to scan</p>
                 </div>
            ) : (
                <textarea
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={getPlaceholder()}
                    className="w-full h-40 pt-16 pb-4 px-2 bg-transparent resize-none focus:outline-none text-lg text-slate-800 placeholder:text-slate-300 font-medium"
                    onDragEnter={handleDrag}
                    onDragLeave={handleDrag}
                    onDragOver={handleDrag}
                    onDrop={handleDrop}
                />
            )}

            <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && setFile(e.target.files[0])}
            />

            {/* Drag Overlay */}
            {dragActive && (
                <div
                    className="absolute inset-0 bg-brand-light/90 backdrop-blur-sm rounded-[2rem] flex flex-col items-center justify-center z-30 border-2 border-brand border-dashed"
                    onDragEnter={handleDrag}
                    onDragLeave={handleDrag}
                    onDragOver={handleDrag}
                    onDrop={handleDrop}
                >
                    <UploadCloud className="w-12 h-12 text-brand mb-4 animate-bounce" />
                    <h3 className="text-xl font-bold text-brand-dark">Drop file to scan</h3>
                </div>
            )}
        </div>

        {/* Action Bar */}
        <div className="px-6 pb-6 flex items-center justify-between">
             <div className="flex items-center gap-4 text-xs font-bold text-slate-300 uppercase tracking-wider">
                <span className="flex items-center gap-1.5"><CheckCircle className="w-3.5 h-3.5 text-emerald-400" /> AES-256</span>
                <span className="flex items-center gap-1.5"><CheckCircle className="w-3.5 h-3.5 text-emerald-400" /> Private</span>
            </div>
            <Button
                onClick={handleAnalyze}
                isLoading={loading}
                disabled={!input && !file}
                icon={<Zap className="w-4 h-4 fill-current" />}
            >
                {loading ? "Analyzing..." : "Initialize Scan"}
            </Button>
        </div>
      </div>
    </div>
  );
};
