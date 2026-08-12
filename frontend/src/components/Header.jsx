import React from 'react';
import { useApp } from '../contexts/AppContext';
import {
  Activity,
  Terminal,
  Cpu,
  Layers,
  Database,
  BookOpen,
  Play,
  Zap,
  ShieldCheck,
  Flame,
} from 'lucide-react';

export const Header = () => {
  const { activeTab, setActiveTab, health, setIsDemoRunning } = useApp();

  const tabs = [
    { id: 'overview', label: 'Overview', icon: BookOpen },
    { id: 'transaction', label: 'Transaction', icon: Zap },
    { id: 'stress', label: 'Stress Test', icon: Flame },
    { id: 'api', label: 'API', icon: Terminal },
    { id: 'architecture', label: 'Architecture', icon: Layers },
    { id: 'system', label: 'System', icon: Activity },
    { id: 'logs', label: 'Logs', icon: Cpu },
    { id: 'docs', label: 'Docs', icon: ShieldCheck },
  ];

  const handleStartDemo = () => {
    setActiveTab('transaction');
    setIsDemoRunning(true);
  };

  const getStatusBadge = () => {
    if (health?.status === 'UP') {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1.5 animate-pulse"></span>
          Backend UP
        </span>
      );
    } else if (health?.status === 'DEGRADED') {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mr-1.5 animate-pulse"></span>
          Degraded
        </span>
      );
    } else {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200">
          <span className="w-1.5 h-1.5 rounded-full bg-rose-500 mr-1.5"></span>
          Offline
        </span>
      );
    }
  };

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-50 backdrop-blur-md bg-white/95 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Brand & Status */}
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-lg bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600 shadow-inner">
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="text-sm font-semibold text-slate-900 tracking-tight">
                  ML Banking Backend
                </h1>
                <span className="text-[10px] font-mono uppercase bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded border border-slate-200">
                  Engineering Console
                </span>
              </div>
              <p className="text-[11px] text-slate-500 font-mono">
                Real-Time ML Fraud Inference • ACID PostgreSQL Engine
              </p>
            </div>
          </div>

          {/* Recruiter One-Click Demo CTA */}
          <div className="flex items-center space-x-3">
            {getStatusBadge()}
            <button
              onClick={handleStartDemo}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 transition-all active:scale-95"
            >
              <Play className="w-3 h-3 fill-current text-slate-500" />
              <span className="text-xs font-medium">Run Demo</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="flex space-x-1 overflow-x-auto no-scrollbar border-t border-slate-100 py-1.5">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-all whitespace-nowrap ${
                  isActive
                    ? 'bg-sky-50 text-sky-700 shadow-sm border border-sky-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-sky-600' : 'text-slate-500'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
};
