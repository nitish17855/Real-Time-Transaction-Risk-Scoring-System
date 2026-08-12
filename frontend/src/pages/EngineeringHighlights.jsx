import React from 'react';
import {
  Award,
  Lock,
  Cpu,
  Database,
  Activity,
  ShieldCheck,
  Zap,
  GitBranch,
  Terminal,
  Server,
  Layers,
  FileCheck,
} from 'lucide-react';

export const EngineeringHighlights = () => {
  const highlights = [
    {
      title: 'ACID Transactions & Atomic Rollback',
      desc: 'All balance mutations run inside Drizzle atomic database transactions. If ML predicts fraud (probability >= 0.70) or an operational error occurs, balance changes are instantly rolled back.',
      icon: Lock,
      badge: 'Database Safety',
    },
    {
      title: 'FOR UPDATE Row-Level Locking',
      desc: 'Acquires PostgreSQL row locks (SELECT ... FOR UPDATE) on sender and receiver account records to eliminate double spending and concurrent race condition vulnerabilities.',
      icon: Database,
      badge: 'Concurrency Control',
    },
    {
      title: 'Optimistic Concurrency Control (Version Column)',
      desc: 'Enforces optimistic version validation (WHERE id = account_id AND version = expected_version). Detects concurrent modifications and rejects outdated transactions cleanly.',
      icon: GitBranch,
      badge: 'Data Integrity',
    },
    {
      title: 'Persistent Python IPC Daemon Process',
      desc: 'Spawns a single long-lived Python child process (predict.py) that pre-loads risk_model.pkl ONCE into RAM. Avoids 500ms+ unpickling latency per HTTP request.',
      icon: Cpu,
      badge: 'MLOps Performance',
    },
    {
      title: 'Exact PaySim Notebook Feature Alignment',
      desc: 'Backend FeatureEngine.js reproduces training notebook preprocessing: sender_balance_change = oldbalanceOrg - newbalanceOrig, receiver_balance_change = newbalanceDest - oldbalanceDest, and One-Hot Encoding drop=first.',
      icon: Zap,
      badge: 'Feature Engineering',
    },
    {
      title: 'Fail-Fast Model Metadata Compatibility Check',
      desc: 'Validates model version, feature engineering specification, and expected feature count on startup. Refuses to start if model weights or schemas mismatch.',
      icon: FileCheck,
      badge: 'Model Safety',
    },
    {
      title: 'End-to-End Correlation Tracing (x-request-id)',
      desc: 'Injects and propagates unique request correlation IDs across Express middleware, Services, Python ML Bridge, PredictionLogs, AuditLogs, and HTTP response headers.',
      icon: Activity,
      badge: 'Observability',
    },
    {
      title: 'Structured JSON Logging with Masking',
      desc: 'Winston logger formats all system logs as structured JSON. Automatically masks passwords, JWT secret tokens, and sensitive bank account details before emitting.',
      icon: Terminal,
      badge: 'Security & Audit',
    },
    {
      title: 'RFC 7807 Problem Details Standard',
      desc: 'All error responses follow the RFC 7807 standard (code, title, detail, status, details), providing machine-readable error handling for API clients.',
      icon: ShieldCheck,
      badge: 'API Standards',
    },
    {
      title: 'Health & Readiness Kubernetes Probes',
      desc: 'Provides /health and /ready endpoints inspecting database pool ping, Python ML daemon responsiveness, and model metadata integrity.',
      icon: Server,
      badge: 'DevOps & SRE',
    },
    {
      title: 'Comprehensive Audit Logging',
      desc: 'Records every API request, IP address, endpoint, HTTP status code, request body, and response payload in the audit_logs database table for compliance auditing.',
      icon: Layers,
      badge: 'Compliance',
    },
    {
      title: 'Dockerized Multi-Runtime Container',
      desc: 'Multi-stage Docker container packaging Node.js 20 runtime alongside Python 3 ML virtual environment (xgboost, pandas, numpy, scikit-learn).',
      icon: Award,
      badge: 'Containerization',
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="bg-white border border-slate-200 p-6 rounded-xl space-y-2 shadow-sm">
        <div className="flex items-center space-x-2">
          <Award className="w-5 h-5 text-amber-600" />
          <h2 className="text-lg font-bold text-slate-900 tracking-tight">Major Backend Engineering Highlights</h2>
        </div>
        <p className="text-xs text-slate-500">
          Core architecture decisions implemented to ensure industrial-grade reliability, security, and low latency.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {highlights.map((item, idx) => {
          const Icon = item.icon;
          return (
            <div
              key={idx}
              className="bg-white border border-slate-200 p-6 rounded-xl space-y-3 hover:border-sky-400 hover:shadow-md transition-all"
            >
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-lg bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-700">
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-[10px] font-mono uppercase bg-slate-100 text-slate-600 px-2 py-0.5 rounded border border-slate-200 font-medium">
                  {item.badge}
                </span>
              </div>

              <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
};
