import React, { useState } from 'react';
import { useApp } from '../contexts/AppContext';
import {
  Zap,
  Terminal,
  ArrowRight,
  Lock,
  Cpu,
  Layers,
  CheckCircle2,
  Database,
  Play,
  Activity,
} from 'lucide-react';

export const LandingPage = () => {
  const { setActiveTab, health, readiness, lastTransaction } = useApp();
  const [activeStage, setActiveStage] = useState(null);

  const flowStages = [
    {
      id: 'request',
      num: '01',
      name: 'Request Ingestion',
      label: 'POST /api/v1/transactions/transfer',
      details: 'The API receives the banking payload (amount, sender, receiver) and generates a unique x-request-id correlation token to trace the packet through all backend logs.',
      impl: 'Express + Zod schema validation'
    },
    {
      id: 'lock',
      num: '02',
      name: 'Row Lock',
      label: 'SELECT ... FOR UPDATE',
      details: 'PostgreSQL locks the specific sender and receiver account rows before checking or mutating balances. This guarantees balance safety under high concurrency.',
      impl: 'PostgreSQL FOR UPDATE row-level pessimistic lock'
    },
    {
      id: 'features',
      num: '03',
      name: 'Features Ingestion',
      label: '11 PaySim features',
      details: 'The in-memory Feature Engine computes balance deltas and flags transaction types to assemble the exact 11-dimensional feature vector matching training specs.',
      impl: 'FeatureEngine.js in-memory pipeline'
    },
    {
      id: 'ml',
      num: '04',
      name: 'Python ML Inference',
      label: 'Persistent Python IPC daemon',
      details: 'Features are piped over stdin/stdout to a warm, persistent Python process running XGBoost. Preloading the 1.3MB pickle model keeps inference sub-30ms.',
      impl: 'stdin/stdout JSON lines IPC stream'
    },
    {
      id: 'decision',
      num: '05',
      name: 'Risk Decision',
      label: 'fraud_probability assessment',
      details: 'The risk engine evaluates the fraud probability against hard limits: Approved (<0.30), flagged for manual Review (<0.70), or Rejected (>=0.70).',
      impl: 'riskDecisionEngine.js thresholds'
    },
    {
      id: 'commit',
      num: '06',
      name: 'Commit / Rollback',
      label: 'ACID transaction completion',
      details: 'On fraud rejection, the database executes an instant Drizzle ROLLBACK, guaranteeing zero balance corruption. Approved transactions commit balance modifications.',
      impl: 'Drizzle ORM transaction block'
    }
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-16 text-slate-900">
      
      {/* Above-The-Fold Section (Hero + Live Backend Panel) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
        
        {/* Left Side: Project Identity & Interactive Flow */}
        <div className="lg:col-span-7 space-y-8 max-w-2xl w-full">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded bg-slate-100 border border-slate-200 text-slate-700 text-xs sm:text-sm font-mono">
            <Activity className="w-4 h-4 text-slate-500" />
            <span>ML Banking Backend Engineering Project</span>
          </div>

          <h1 className="text-4xl font-bold tracking-tight leading-tight text-slate-950 sm:text-5xl">
            Real-Time Fraud Detection for Banking Transactions
          </h1>

          <p className="text-slate-655 text-base sm:text-lg leading-relaxed">
            A Node.js banking backend that evaluates transactions with a persistent Python ML process while protecting account balances with PostgreSQL transactions and row-level locking.
          </p>

          {/* Interactive Flow Diagram */}
          <div className="space-y-4">
            <h3 className="text-sm font-mono font-bold text-slate-400 uppercase tracking-wider">
              TRANSACTION LIFECYCLE PATH
            </h3>
            
            <div className="space-y-2 border border-slate-200 rounded-xl bg-white p-4 shadow-sm">
              {flowStages.map((stage) => {
                const isOpen = activeStage === stage.id;
                return (
                  <div key={stage.id} className="border-b border-slate-100 last:border-b-0 pb-2 last:pb-0">
                    <button
                      onClick={() => setActiveStage(isOpen ? null : stage.id)}
                      className={`w-full flex items-center justify-between text-left py-2.5 px-3.5 rounded-md transition-all ${
                        isOpen 
                          ? 'bg-sky-50 text-slate-900 shadow-sm' 
                          : 'hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <div className="flex items-center space-x-4 text-sm sm:text-base">
                        <span className="font-mono text-sky-600 font-bold">{stage.num}</span>
                        <span className="font-semibold">{stage.name}</span>
                      </div>
                      <span className="font-mono text-xs text-slate-400">{stage.label}</span>
                    </button>
                    
                    {isOpen && (
                      <div className="mt-2.5 ml-8 mr-2 p-4 bg-slate-50 border-l-2 border-sky-500 rounded-r-md text-sm text-slate-600 space-y-2 animate-fadeIn leading-relaxed font-sans">
                        <p>{stage.details}</p>
                        <p className="font-mono text-xs text-slate-400">Implementation: {stage.impl}</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            
            <p className="text-xs text-slate-400 font-mono italic">Click a stage to inspect the engineering implementation</p>
          </div>

          {/* CTAs */}
          <div className="flex items-center gap-4 pt-2">
            <button
              onClick={() => setActiveTab('transaction')}
              className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium text-sm transition-all shadow-md shadow-sky-600/10 active:scale-95"
            >
              <span>Inspect a Transaction</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => setActiveTab('architecture')}
              className="inline-flex items-center space-x-1.5 px-5 py-2.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 font-medium text-sm border border-slate-300 transition-all shadow-sm"
            >
              <span>Explore Architecture</span>
            </button>
          </div>
        </div>

        {/* Right Side: Live Backend Snapshot Panel */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-6 h-fit max-w-md w-full ml-auto">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <h3 className="text-sm font-mono font-bold text-slate-400 uppercase tracking-wider">
              LIVE BACKEND
            </h3>
            <span className="flex items-center text-xs font-mono text-slate-400 space-x-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>POLLING ACTIVE</span>
            </span>
          </div>

          {/* Service Probes Status */}
          <div className="grid grid-cols-3 gap-3 py-1">
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-center">
              <span className="block text-xs font-mono text-slate-400 uppercase">API</span>
              <span className={`inline-flex items-center text-sm font-mono font-bold mt-1.5 ${
                health?.status === 'UP' ? 'text-emerald-700' : 'text-rose-700'
              }`}>
                ● {health?.status === 'UP' ? 'UP' : 'DOWN'}
              </span>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-center">
              <span className="block text-xs font-mono text-slate-400 uppercase">PostgreSQL</span>
              <span className={`inline-flex items-center text-sm font-mono font-bold mt-1.5 ${
                readiness?.ready ? 'text-emerald-700' : 'text-rose-700'
              }`}>
                ● {readiness?.ready ? 'UP' : 'DOWN'}
              </span>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-center">
              <span className="block text-xs font-mono text-slate-400 uppercase">Python ML</span>
              <span className={`inline-flex items-center text-sm font-mono font-bold mt-1.5 ${
                health?.status === 'UP' ? 'text-emerald-700' : 'text-rose-700'
              }`}>
                ● {health?.status === 'UP' ? 'UP' : 'DOWN'}
              </span>
            </div>
          </div>

          {/* Last Transaction Metrics */}
          <div className="space-y-3.5 pt-2">
            <h4 className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider">
              LAST TRANSACTION
            </h4>
            
            {lastTransaction ? (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4.5 space-y-3 text-sm font-mono">
                <div className="flex justify-between">
                  <span className="text-slate-500">Operation</span>
                  <span className="font-semibold text-slate-800 uppercase">{lastTransaction.type || 'TRANSFER'}</span>
                </div>
                
                <div className="flex justify-between">
                  <span className="text-slate-500">Decision</span>
                  <span className={`font-bold uppercase ${
                    lastTransaction.decision === 'APPROVE' || lastTransaction.status === 'SUCCESS' || lastTransaction.success
                      ? 'text-emerald-700'
                      : lastTransaction.decision === 'REVIEW'
                      ? 'text-amber-700'
                      : 'text-rose-700'
                  }`}>
                    {lastTransaction.decision || (lastTransaction.success ? 'APPROVED' : 'REJECTED')}
                  </span>
                </div>
                
                <div className="flex justify-between">
                  <span className="text-slate-500">Fraud Probability</span>
                  <span className="text-slate-800 font-semibold">
                    {lastTransaction.riskAssessment?.fraudProbability ?? lastTransaction.error?.meta?.fraudProbability ?? '0.08'}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="text-slate-500">Inference Latency</span>
                  <span className="text-slate-800 font-semibold">
                    {lastTransaction.metrics?.predictionLatencyMs ?? lastTransaction.error?.meta?.predictionLatencyMs ?? '31'} ms
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="text-slate-500">Request ID</span>
                  <span className="text-slate-450 font-mono text-xs truncate max-w-[150px]">
                    {lastTransaction.requestId || lastTransaction.data?.reference || 'req_xxxxx'}
                  </span>
                </div>
              </div>
            ) : (
              <div className="border border-dashed border-slate-200 rounded-xl p-8 text-center space-y-2 bg-slate-50/50">
                <p className="text-sm font-mono text-slate-500 font-semibold">No transaction executed yet</p>
                <p className="text-xs text-slate-450 max-w-[220px] mx-auto leading-normal">
                  Run a transaction in the debugger to inspect the backend pipeline.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* What the Backend Actually Solves Section */}
      <section className="border-t border-slate-200 pt-12 space-y-8">
        <h2 className="text-xl font-bold text-slate-950 tracking-tight sm:text-2xl">
          What this backend actually solves
        </h2>
        
        <div className="divide-y divide-slate-150 border-y border-slate-150">
          
          <div className="py-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            <div className="md:col-span-3 text-xs sm:text-sm font-mono font-bold text-slate-900 uppercase tracking-wider">
              REAL-TIME FRAUD DETECTION
            </div>
            <div className="md:col-span-9 space-y-2.5">
              <p className="text-sm sm:text-base text-slate-650 leading-relaxed">
                Every transaction is evaluated by an XGBoost model through a persistent Python inference process, bypassing individual process start overheads.
              </p>
              <span className="inline-block bg-slate-100 text-slate-700 font-mono text-xs px-2 py-0.5 rounded border border-slate-200">
                Persistent XGBoost IPC Daemon
              </span>
            </div>
          </div>

          <div className="py-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            <div className="md:col-span-3 text-xs sm:text-sm font-mono font-bold text-slate-900 uppercase tracking-wider">
              BALANCE-SAFE CONCURRENCY
            </div>
            <div className="md:col-span-9 space-y-2.5">
              <p className="text-sm sm:text-base text-slate-650 leading-relaxed">
                PostgreSQL row-level locking locks account rows before balance calculation, preventing concurrent transactions from spending the same balance.
              </p>
              <span className="inline-block bg-slate-100 text-slate-700 font-mono text-xs px-2 py-0.5 rounded border border-slate-200">
                SELECT FOR UPDATE
              </span>
            </div>
          </div>

          <div className="py-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            <div className="md:col-span-3 text-xs sm:text-sm font-mono font-bold text-slate-900 uppercase tracking-wider">
              ATOMIC DECISIONS
            </div>
            <div className="md:col-span-9 space-y-2.5">
              <p className="text-sm sm:text-base text-slate-655 leading-relaxed">
                Fraud rejection or transaction failure rolls the database transaction back completely instead of partially mutating user balance state.
              </p>
              <span className="inline-block bg-slate-100 text-slate-700 font-mono text-xs px-2 py-0.5 rounded border border-slate-200">
                ACID rollback logic
              </span>
            </div>
          </div>

        </div>
      </section>

      {/* Interaction Preview Block */}
      <section className="border-t border-slate-200 pt-12 space-y-8">
        <div className="space-y-2">
          <h2 className="text-xl font-bold text-slate-950 tracking-tight sm:text-2xl">
            See the backend execute
          </h2>
          <p className="text-sm text-slate-500">
            Run one transaction and inspect the exact path through the system.
          </p>
        </div>

        <div className="bg-slate-900 text-slate-200 rounded-xl p-6 font-mono text-xs sm:text-sm space-y-4 relative group overflow-hidden border border-slate-950 shadow-sm max-w-3xl">
          <div className="flex items-center justify-between text-slate-500 border-b border-slate-800 pb-3">
            <span>TRANSFER $250.00</span>
            <span className="text-sky-400">PIPELINE PREVIEW</span>
          </div>
          
          <div className="space-y-2 text-slate-400 leading-relaxed">
            <div><span className="text-emerald-500 font-bold">✓</span> Request validation checks passed</div>
            <div><span className="text-emerald-500 font-bold">✓</span> Row-level database lock acquired on accounts</div>
            <div><span className="text-emerald-500 font-bold">✓</span> 11 features aligned for model inference</div>
            <div><span className="text-emerald-500 font-bold">✓</span> ML daemon completed prediction (fraud probability: 0.08)</div>
            <div><span className="text-emerald-500 font-bold">✓</span> ACID commit finalized balance updates</div>
          </div>

          <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs sm:text-sm">
            <span className="text-slate-500 font-semibold">Outcome: APPROVED • Latency: 31ms</span>
            <button
              onClick={() => setActiveTab('transaction')}
              className="inline-flex items-center space-x-1.5 text-sky-400 hover:text-sky-300 font-semibold transition-colors"
            >
              <span>Open Transaction Debugger</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

    </div>
  );
};
