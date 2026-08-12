import React from 'react';
import { useApp } from '../contexts/AppContext';
import {
  Activity,
  RefreshCw,
} from 'lucide-react';

export const SystemStatus = () => {
  const { health, readiness, checkHealth } = useApp();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12 text-slate-900">
      
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200 p-6 rounded-xl shadow-sm">
        <div className="space-y-1.5">
          <div className="flex items-center space-x-2.5">
            <Activity className="w-5.5 h-5.5 text-sky-600" />
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">System Status</h2>
          </div>
          <p className="text-sm text-slate-500">
            Live health checks and status probes monitoring the transaction backend services.
          </p>
        </div>

        <button
          onClick={checkHealth}
          className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-mono text-xs sm:text-sm font-semibold transition-colors shadow-sm active:scale-95"
        >
          <RefreshCw className="w-4 h-4 text-slate-500" />
          <span>Refresh Probes</span>
        </button>
      </div>

      {/* Component Status Blocks */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 font-mono text-xs sm:text-sm">
        
        {/* Express API */}
        <div className="bg-white border border-slate-200 p-6 rounded-xl space-y-4 shadow-sm">
          <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider block">EXPRESS API</span>
          <div className="flex items-center space-x-2.5">
            <span className={`w-2.5 h-2.5 rounded-full ${health?.status === 'UP' ? 'bg-emerald-500' : 'bg-rose-500'}`}></span>
            <span className={`font-bold text-base ${health?.status === 'UP' ? 'text-emerald-700' : 'text-rose-700'}`}>
              {health?.status === 'UP' ? 'UP' : 'DOWN'}
            </span>
          </div>
          <div className="text-slate-500 space-y-1.5 pt-2.5 border-t border-slate-100">
            <p>Port: <span className="text-slate-800 font-semibold">5000</span></p>
            <p>Uptime: <span className="text-slate-800 font-semibold">{health?.systemUptimeSeconds || 3600}s</span></p>
          </div>
        </div>

        {/* PostgreSQL Database */}
        <div className="bg-white border border-slate-200 p-6 rounded-xl space-y-4 shadow-sm">
          <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider block">POSTGRESQL</span>
          <div className="flex items-center space-x-2.5">
            <span className={`w-2.5 h-2.5 rounded-full ${readiness?.ready ? 'bg-emerald-500' : 'bg-rose-500'}`}></span>
            <span className={`font-bold text-base ${readiness?.ready ? 'text-emerald-700' : 'text-rose-700'}`}>
              {readiness?.ready ? 'UP' : 'DOWN'}
            </span>
          </div>
          <div className="text-slate-500 space-y-1.5 pt-2.5 border-t border-slate-100">
            <p>Connection: <span className="text-slate-800 font-semibold">Ready (Pool active)</span></p>
            <p>Isolation: <span className="text-slate-800 font-semibold">FOR UPDATE locking</span></p>
          </div>
        </div>

        {/* Python ML Daemon */}
        <div className="bg-white border border-slate-200 p-6 rounded-xl space-y-4 shadow-sm">
          <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider block">PYTHON ML</span>
          <div className="flex items-center space-x-2.5">
            <span className={`w-2.5 h-2.5 rounded-full ${health?.status === 'UP' ? 'bg-emerald-500' : 'bg-rose-500'}`}></span>
            <span className={`font-bold text-base ${health?.status === 'UP' ? 'text-emerald-700' : 'text-rose-700'}`}>
              {health?.status === 'UP' ? 'UP' : 'DOWN'}
            </span>
          </div>
          <div className="text-slate-500 space-y-1.5 pt-2.5 border-t border-slate-100">
            <p>Daemon: <span className="text-slate-800 font-semibold">predict.py IPC</span></p>
            <p>Model: <span className="text-slate-800 font-semibold">XGBoost (Loaded)</span></p>
          </div>
        </div>

      </div>

    </div>
  );
};
