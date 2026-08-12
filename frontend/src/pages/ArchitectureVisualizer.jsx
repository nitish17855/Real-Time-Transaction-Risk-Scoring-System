import React, { useState, useEffect } from 'react';
import {
  Layers,
  Cpu,
  Database,
  Lock,
  ShieldCheck,
  Zap,
  Play,
  CheckCircle2,
  Code,
  Activity,
  Terminal,
} from 'lucide-react';
import { CodeBlock } from '../components/CodeBlock';

export const ArchitectureVisualizer = () => {
  const [animatingStep, setAnimatingStep] = useState(0);
  const [selectedNode, setSelectedNode] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);

  const architectureNodes = [
    {
      id: 'client',
      name: 'Client API Gateway',
      icon: Terminal,
      desc: 'Dispatches signed HTTPS POST request with Bearer JWT and payload.',
      detail: 'The frontend or external API consumer initiates a banking transaction. An Axios client interceptor attaches correlation headers (x-request-id) and user authentication credentials.',
      code: `// Client Request Dispatch
const res = await apiClient.post('/api/v1/transactions/transfer', {
  receiverAccountNumber: '1098765432',
  amount: 250.00
});`,
      latency: '~2ms',
    },
    {
      id: 'express',
      name: 'Express Router & Middleware',
      icon: Activity,
      desc: 'Assigns unique x-request-id & initializes Winston structured logging context.',
      detail: 'Express middleware ensures request correlation across async threads, sanitizes headers, and sets up real-time audit logging context before business logic execution.',
      code: `// Request ID Middleware
export const requestIdMiddleware = (req, res, next) => {
  req.requestId = req.headers['x-request-id'] || \`req_\${crypto.randomUUID()}\`;
  res.setHeader('x-request-id', req.requestId);
  next();
};`,
      latency: '<1ms',
    },
    {
      id: 'validator',
      name: 'Zod Validation Pipeline',
      icon: ShieldCheck,
      desc: 'Validates transfer schemas, decimal precision, and parameter constraints.',
      detail: 'Strict schema enforcement guarantees that negative amounts, invalid account numbers, or malformed strings never touch database transactions or ML feature calculations.',
      code: `// Zod Schema Definition
export const transferSchema = z.object({
  receiverAccountNumber: z.string().min(8).max(20),
  amount: z.number().positive().max(1_000_000),
});`,
      latency: '<1ms',
    },
    {
      id: 'txService',
      name: 'Transaction Orchestrator',
      icon: Layers,
      desc: 'Wraps balance checks and ML inference inside atomic db.transaction().',
      detail: 'Coordinates row locking, balance consistency checks, ML scoring, and final ledger insertion within an ACID boundary.',
      code: `// Drizzle Transaction Orchestrator
await db.transaction(async (tx) => {
  const sender = await accountRepo.findByIdWithLock(senderId, tx);
  const receiver = await accountRepo.findByAccountNumberWithLock(receiverAcc, tx);
  // Verify balances & invoke ML fraud assessment
});`,
      latency: '~3ms',
    },
    {
      id: 'postgres_lock',
      name: 'PostgreSQL FOR UPDATE Lock',
      icon: Lock,
      desc: 'Acquires row-level pessimistic locks and reads active version counters.',
      detail: 'Row-level locking guarantees zero balance race conditions during high-concurrency bursts, eliminating double-spending risks.',
      code: `// Pessimistic Row Lock Query
SELECT * FROM accounts 
WHERE id = $1 
FOR UPDATE;`,
      latency: '~2ms',
    },
    {
      id: 'featureEngine',
      name: 'PaySim Feature Engine',
      icon: Zap,
      desc: 'Computes 11 feature vector dimensions matching the Kaggle training dataset.',
      detail: 'Generates real-time features: amount, old/new balance deltas, and one-hot transaction type encodings identical to the Python training pipeline.',
      code: `// 11 PaySim Features Construction
const vector = [
  amount,
  oldbalanceOrg,
  newbalanceOrig,
  oldbalanceDest,
  newbalanceDest,
  oldbalanceOrg - newbalanceOrig, // sender_balance_change
  newbalanceDest - oldbalanceDest, // receiver_balance_change
  type === 'CASH_OUT' ? 1 : 0,
  type === 'DEBIT' ? 1 : 0,
  type === 'PAYMENT' ? 1 : 0,
  type === 'TRANSFER' ? 1 : 0,
];`,
      latency: '<1ms',
    },
    {
      id: 'pythonML',
      name: 'Python ML Daemon (IPC)',
      icon: Cpu,
      desc: 'Real-time inference over persistent stdin/stdout IPC streams.',
      detail: 'Spawns a long-lived Python child process (predict.py) that keeps the XGBoost model preloaded in memory, eliminating process startup overhead.',
      code: `// Node.js IPC Message Dispatch
this.childProcess.stdin.write(
  JSON.stringify({ requestId, features: vector }) + '\\n'
);`,
      latency: '~15-25ms',
    },
    {
      id: 'riskEngine',
      name: 'Risk Decision Engine',
      icon: ShieldCheck,
      desc: 'Evaluates probability against risk thresholds (<0.3 Approve, >=0.7 Reject).',
      detail: 'Applies deterministic governance rules: transactions with high fraud probabilities trigger an immediate FraudRejectedError, causing Drizzle to execute an atomic ROLLBACK.',
      code: `// Risk Decision Rules
if (fraudProbability >= 0.70) {
  throw new FraudRejectedError('High ML fraud risk score', { decision: 'REJECT' });
} else if (fraudProbability >= 0.30) {
  // Decision: REVIEW (Flag for compliance review)
}`,
      latency: '<1ms',
    },
    {
      id: 'postgres_commit',
      name: 'Atomic Commit / Rollback',
      icon: Database,
      desc: 'Applies balance mutations, creates prediction_logs, and commits ledger state.',
      detail: 'Commits updated account balances with optimistic version validation (version = version + 1) or safely aborts without state contamination.',
      code: `// Balance Update & Audit Log Commit
await accountRepo.updateBalance(senderId, newBalance, version, tx);
await predictionLogRepo.createLog({ ...metrics }, tx);
// Commit transaction`,
      latency: '~4ms',
    },
  ];

  useEffect(() => {
    if (!isAutoPlaying) return;
    const timer = setInterval(() => {
      setAnimatingStep((prev) => {
        const next = (prev + 1) % architectureNodes.length;
        setSelectedNode(next);
        return next;
      });
    }, 3000);
    return () => clearInterval(timer);
  }, [isAutoPlaying, architectureNodes.length]);

  const activeNode = architectureNodes[selectedNode];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200 p-6 rounded-xl shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <Layers className="w-5 h-5 text-purple-600" />
            <h2 className="text-lg font-bold text-slate-900 tracking-tight">Interactive Backend Architecture & Data Flow</h2>
          </div>
          <p className="text-xs text-slate-500">
            Observe the lifecycle of a banking transaction traversing Express, Drizzle ORM, the Python ML IPC daemon, and PostgreSQL.
          </p>
        </div>

        <button
          onClick={() => setIsAutoPlaying((prev) => !prev)}
          className={`inline-flex items-center space-x-2 px-4 py-2 rounded-lg font-medium text-xs shadow-sm transition-all active:scale-95 border ${
            isAutoPlaying
              ? 'bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100'
              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
          }`}
        >
          <Play className={`w-3.5 h-3.5 ${isAutoPlaying ? 'fill-current' : ''}`} />
          <span>{isAutoPlaying ? 'Pause Animation' : 'Resume Animation'}</span>
        </button>
      </div>

      {/* Interactive Step Timeline Nodes */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6 shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <span className="text-xs font-mono font-semibold text-slate-800 uppercase flex items-center space-x-2">
            <Activity className="w-3.5 h-3.5 text-sky-600" />
            <span>End-to-End Pipeline Stage Flow (Click Any Node to Inspect)</span>
          </span>
          <span className="text-[11px] font-mono text-emerald-700 flex items-center space-x-1.5 font-semibold">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>Total End-to-End Latency: &lt;45ms</span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-9 gap-3">
          {architectureNodes.map((node, idx) => {
            const Icon = node.icon;
            const isCurrent = animatingStep === idx;
            const isSelected = selectedNode === idx;

            return (
              <button
                key={node.id}
                onClick={() => {
                  setSelectedNode(idx);
                  setAnimatingStep(idx);
                  setIsAutoPlaying(false);
                }}
                className={`p-3 rounded-lg border text-left text-xs space-y-2 transition-all flex flex-col justify-between ${
                  isSelected
                    ? 'bg-sky-50 border-sky-400 text-sky-900 shadow-sm ring-1 ring-sky-400 scale-[1.02]'
                    : isCurrent
                    ? 'bg-purple-50 border-purple-300 text-purple-900'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center justify-between font-mono text-[10px] w-full">
                  <span className="font-semibold text-slate-400">0{idx + 1}</span>
                  {isCurrent ? (
                    <span className="w-2 h-2 rounded-full bg-sky-500 animate-ping"></span>
                  ) : (
                    <Icon className="w-3.5 h-3.5 text-slate-400" />
                  )}
                </div>

                <div>
                  <p className="font-bold text-xs text-slate-900 leading-tight">{node.name}</p>
                  <p className="text-[10px] text-slate-500 mt-1 font-mono">{node.latency}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Node Deep-Dive Inspection */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center space-x-2">
              <Code className="w-5 h-5 text-sky-600" />
              <h3 className="text-sm font-semibold text-slate-900">Component Specification: {activeNode.name}</h3>
            </div>
            <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-100 text-sky-700 border border-slate-200">
              Stage 0{selectedNode + 1} / 0{architectureNodes.length}
            </span>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">{activeNode.detail}</p>

          <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 space-y-2">
            <div className="flex items-center justify-between text-xs font-mono text-slate-600">
              <span>Expected Stage Overhead:</span>
              <strong className="text-emerald-700">{activeNode.latency}</strong>
            </div>
            <div className="flex items-center justify-between text-xs font-mono text-slate-600">
              <span>Failure Handling Strategy:</span>
              <strong className="text-sky-700">RFC 7807 Standard Error</strong>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 space-y-4">
          <CodeBlock
            title={`${activeNode.name} — Implementation Code Snippet`}
            data={activeNode.code}
            language="javascript"
          />
        </div>
      </div>
    </div>
  );
};
