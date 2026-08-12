import React, { useState, useEffect } from 'react';
import { useApp } from '../contexts/AppContext';
import { apiClient } from '../api/client';
import { CodeBlock } from '../components/CodeBlock';
import { AccountManager } from '../components/AccountManager';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Send,
  ShieldCheck,
  Cpu,
  Layers,
  Database,
  CheckCircle2,
  AlertTriangle,
  Play,
  Zap,
  Lock,
  ArrowRight,
  Sparkles,
  FileText,
  Activity,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

export const Simulator = () => {
  const { accountSummary, isDemoRunning, setIsDemoRunning, fetchAccountSummary, setLastTransaction } = useApp();

  const [type, setType] = useState('TRANSFER');
  const [receiverAccountNumber, setReceiverAccountNumber] = useState('1098765432');
  const [amount, setAmount] = useState('250.00');
  const [merchantId, setMerchantId] = useState('MERCHANT_AMAZON_01');
  const [loading, setLoading] = useState(false);
  const [currentStage, setCurrentStage] = useState(0);
  const [executionResult, setExecutionResult] = useState(null);
  const [errorResult, setErrorResult] = useState(null);
  const [selectedScenario, setSelectedScenario] = useState('low-risk');
  const [expandedStage, setExpandedStage] = useState(null);

  // Kafka Pipeline state
  const [useKafka, setUseKafka] = useState(false);
  const [kafkaLogs, setKafkaLogs] = useState([]);
  const [kafkaMetrics, setKafkaMetrics] = useState({
    produced: 0,
    consumed: 0,
    predicted: 0,
    processed: 0,
    errors: 0,
    fraudCount: 0,
    legitCount: 0,
    avgLatencyMs: 0,
    kafkaLag: 0,
    processingRate: 0,
  });

  const fetchPipelineConfig = async () => {
    try {
      const res = await apiClient.get('/api/v1/config/pipeline');
      setUseKafka(res.data.data.useKafka);
    } catch (err) {
      console.error('Failed to fetch pipeline config:', err);
    }
  };

  const togglePipelineConfig = async (val) => {
    try {
      const res = await apiClient.post('/api/v1/config/pipeline', { useKafka: val });
      setUseKafka(res.data.data.useKafka);
    } catch (err) {
      console.error('Failed to set pipeline config:', err);
    }
  };

  const fetchKafkaMetrics = async () => {
    try {
      const res = await apiClient.get('/api/v1/kafka/metrics');
      setKafkaMetrics(res.data.data);
    } catch (err) {
      console.error('Error fetching kafka metrics:', err);
    }
  };

  const scenarios = [
    {
      id: 'low-risk',
      title: 'Standard Transfer ($250)',
      badge: 'Approve (200 OK)',
      badgeColor: 'text-emerald-700 bg-emerald-50 border-emerald-200',
      type: 'TRANSFER',
      amount: '250.00',
      receiver: '1098765432',
      desc: 'Typical peer-to-peer transfer with low risk probability.',
    },
    {
      id: 'review-risk',
      title: 'Elevated Amount ($7,500)',
      badge: 'Review (202 Accepted)',
      badgeColor: 'text-amber-700 bg-amber-50 border-amber-200',
      type: 'TRANSFER',
      amount: '7500.00',
      receiver: '1098765432',
      desc: 'Substantial transfer requiring compliance review flag.',
    },
    {
      id: 'fraud-risk',
      title: 'Outlier Fraud Risk ($75,005)',
      badge: 'Reject (422 Blocked)',
      badgeColor: 'text-rose-700 bg-rose-50 border-rose-200',
      type: 'TRANSFER',
      amount: '75000.00',
      receiver: '1098765432',
      desc: 'Anomalous outlier triggering ML fraud rejection and DB rollback.',
    },
    {
      id: 'payment',
      title: 'Merchant Payment ($89.99)',
      badge: 'Payment (200 OK)',
      badgeColor: 'text-sky-700 bg-sky-50 border-sky-200',
      type: 'PAYMENT',
      amount: '89.99',
      receiver: '',
      desc: 'Merchant debit deduction with real-time risk check.',
    },
    {
      id: 'cash-in',
      title: 'Cash-In Deposit ($500)',
      badge: 'Deposit (200 OK)',
      badgeColor: 'text-indigo-700 bg-indigo-50 border-indigo-200',
      type: 'CASH_IN',
      amount: '500.00',
      receiver: '',
      desc: 'Adds funds to available balance (baseline ML features).',
    },
  ];


  useEffect(() => {
    fetchPipelineConfig();
  }, []);

  useEffect(() => {
    let eventSource = null;
    if (useKafka) {
      // Connect to SSE Endpoint on Backend
      const port = 5000;
      eventSource = new EventSource(`http://localhost:${port}/api/v1/kafka/stream`);

      eventSource.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          
          if (payload.type === 'HEARTBEAT') {
            if (payload.metrics) {
              setKafkaMetrics(payload.metrics);
            }
            return;
          }

          const timestamp = new Date(payload.timestamp).toLocaleTimeString();
          let logMsg = '';
          
          if (payload.type === 'PRODUCED') {
            logMsg = `[${timestamp}] 📤 PRODUCED: transactionId: ${payload.transactionId} | type: ${payload.data?.type} | amount: $${payload.data?.amount}`;
          } else if (payload.type === 'CONSUMED') {
            logMsg = `[${timestamp}] 📥 CONSUMED: transactionId: ${payload.transactionId}`;
          } else if (payload.type === 'PREDICTED') {
            logMsg = `[${timestamp}] 🎯 PREDICTED: transactionId: ${payload.transactionId} | riskScore: ${payload.data?.fraudProbability} | decision: ${payload.data?.decision}`;
          } else if (payload.type === 'ERROR') {
            logMsg = `[${timestamp}] ❌ ERROR: transactionId: ${payload.transactionId} | reason: ${payload.data?.error}`;
          }

          if (logMsg) {
            setKafkaLogs((prev) => [logMsg, ...prev].slice(0, 100));
          }

          // Fetch fresh metrics after receiving telemetry message
          fetchKafkaMetrics();
        } catch (err) {
          console.error('Error parsing SSE event:', err);
        }
      };

      eventSource.onerror = (err) => {
        console.error('EventSource connection error:', err);
        eventSource.close();
      };
    } else {
      setKafkaLogs([]);
    }

    return () => {
      if (eventSource) {
        eventSource.close();
      }
    };
  }, [useKafka]);

  useEffect(() => {
    if (isDemoRunning) {
      runAutomatedDemo();
    }
  }, [isDemoRunning]);


  const applyScenario = (scenario) => {
    setSelectedScenario(scenario.id);
    setType(scenario.type);
    setAmount(scenario.amount);
    if (scenario.receiver) {
      setReceiverAccountNumber(scenario.receiver);
    }
  };

  const runAutomatedDemo = async () => {
    applyScenario(scenarios[0]);
    await executeTransaction('TRANSFER', '1098765432', '250.00');
    setIsDemoRunning(false);
  };

  const executeTransaction = async (txType = type, receiver = receiverAccountNumber, amt = amount) => {
    setLoading(true);
    setErrorResult(null);
    setExecutionResult(null);
    setCurrentStage(1);
    setExpandedStage(null);

    const stepInterval = setInterval(() => {
      setCurrentStage((prev) => (prev < 5 ? prev + 1 : prev));
    }, 150);

    try {
      let endpoint = `/api/v1/transactions/transfer`;
      let payload = { amount: Number(amt) };

      if (txType === 'TRANSFER') {
        endpoint = `/api/v1/transactions/transfer`;
        payload.receiverAccountNumber = receiver;
      } else if (txType === 'PAYMENT') {
        endpoint = `/api/v1/transactions/payment`;
        payload.merchantId = merchantId;
      } else if (txType === 'CASH_IN') {
        endpoint = `/api/v1/transactions/cash-in`;
      } else if (txType === 'CASH_OUT') {
        endpoint = `/api/v1/transactions/cash-out`;
      } else if (txType === 'DEBIT') {
        endpoint = `/api/v1/transactions/debit`;
      }

      const res = await apiClient.post(endpoint, payload);

      clearInterval(stepInterval);
      setCurrentStage(6);
      setExecutionResult(res.data);
      setLastTransaction(res.data);
      fetchAccountSummary();
    } catch (err) {
      clearInterval(stepInterval);
      setCurrentStage(6);

      const errData = err.response?.data || {
        success: false,
        error: {
          code: 'CONNECTION_ERROR',
          title: 'Connection Error',
          detail: err.message,
        },
      };
      setErrorResult(errData);
      setLastTransaction(errData);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    executeTransaction();
  };

  const fraudProbability = executionResult?.data?.riskAssessment?.fraudProbability ?? errorResult?.error?.meta?.fraudProbability ?? null;
  const predictionLatency = executionResult?.data?.metrics?.predictionLatencyMs ?? errorResult?.error?.meta?.predictionLatencyMs ?? null;
  const totalLatency = executionResult?.data?.metrics?.totalTransactionLatencyMs ?? null;
  const isFraudRejected = errorResult?.error?.code === 'FRAUD_REJECTED' || (errorResult && fraudProbability >= 0.70);

  const timelineStages = [
    {
      id: 1,
      name: 'Request Ingestion',
      subtitle: useKafka ? 'Minimal validation & queueing' : `POST /api/v1/transactions/${type.toLowerCase()}`,
      what: useKafka
        ? 'The API server receives the request, runs basic format validation, and creates a PENDING transaction row.'
        : `The API server receives the payload (amount: $${amount}) and assigns a unique x-request-id correlation token.`,
      why: useKafka
        ? 'Enables fast HTTP ingestion (response in <5ms) without waiting for downstream ML prediction.'
        : 'Permits end-to-end trace correlation of logs and telemetry across service layers and database states.',
      without: useKafka
        ? 'HTTP thread pools get exhausted waiting for ML inference under high concurrency.'
        : 'Debugging live concurrent transactions fails completely because individual steps cannot be grouped.'
    },
    {
      id: 2,
      name: useKafka ? 'Kafka Produce' : 'Row Lock',
      subtitle: useKafka ? "Publish to 'transactions' topic" : 'PostgreSQL FOR UPDATE row lock',
      what: useKafka
        ? "Node backend publishes the transaction ID and raw feature parameters to the 'transactions' topic."
        : 'The service initiates an ACID transaction and locks the sender and receiver account rows in the database.',
      why: useKafka
        ? 'Buffers incoming events on a persistent cluster, decoupling ingestion from ML processing speed.'
        : 'Prevents race conditions where two simultaneous transactions attempt to read and spend the same balance.',
      without: useKafka
        ? 'Incoming transactions are rejected with HTTP errors when processing rate capacity is exceeded.'
        : 'A race condition will allow double-spending, leading to balance inconsistency and negative accounts.'
    },
    {
      id: 3,
      name: useKafka ? 'Instant Ingestion Response' : 'Feature Engineering',
      subtitle: useKafka ? 'Return 202 Accepted' : '11-feature PaySim vector construction',
      what: useKafka
        ? 'The server returns HTTP 202 Accepted to the frontend immediately, releasing the HTTP request connection.'
        : 'Calculates historical balances, deltas, and one-hot encodes transaction flags to form a structured input array.',
      why: useKafka
        ? 'Frees up HTTP handler threads immediately, preventing bottlenecking or gateway server crashes.'
        : 'Translates raw JSON attributes into the precise mathematical columns expected by the XGBoost model.',
      without: useKafka
        ? 'The server returns 504 gateway timeout or drops connections under high client pressure.'
        : 'The model fails to process raw JSON, resulting in system crashes or complete risk assessment failure.'
    },
    {
      id: 4,
      name: useKafka ? 'Asynchronous Consume' : 'Python ML Inference',
      subtitle: useKafka ? 'confluent-kafka subscriber' : 'Persistent Python child process daemon',
      what: useKafka
        ? "The separate Python ML Worker consumes the transaction event from the 'transactions' topic at its own pace."
        : 'Streams features via stdin/stdout IPC to the pre-warmed Python process running the model in memory.',
      why: useKafka
        ? 'Decouples ML processing from web API ingestion, allowing the worker to run at maximum available speed.'
        : 'Bypasses the 500ms+ runtime startup penalty of spawning Python virtual environments per API call.',
      without: useKafka
        ? 'Web APIs are forced to process ML predictions in real-time, blocking the connection pool.'
        : 'Inference latency spikes to 500ms+, breaching banking SLA bounds and bottlenecking throughput.'
    },
    {
      id: 5,
      name: useKafka ? 'XGBoost Prediction' : 'Risk Decision Engine',
      subtitle: useKafka ? 'Python worker inference' : 'Risk policy threshold check',
      what: useKafka
        ? 'The Python worker performs feature engineering, evaluates the XGBoost model, and calculates the fraud score.'
        : `Evaluates fraud risk probability against policies: Approved (<0.30), Review (<0.70), or Blocked (>=0.70).`,
      why: useKafka
        ? 'Ensures model execution runs safely in a dedicated worker environment separate from the API server.'
        : 'Applies compliance logic at the gateway to act instantly on statistical predictions.',
      without: useKafka
        ? 'Model inference must run inside the Node server, consuming CPU resources needed for HTTP handlers.'
        : 'Predictions remain numeric probabilities without immediate enforcement rules.'
    },
    {
      id: 6,
      name: useKafka ? 'PostgreSQL Async Write' : 'Database Commit / Rollback',
      subtitle: useKafka ? 'Asynchronous database mutation' : isFraudRejected ? 'ACID Rollback execution' : 'ACID Commit execution',
      what: useKafka
        ? 'The Python worker opens a DB transaction, acquires FOR UPDATE row locks, mutates balances (if allowed), and saves logs/alerts.'
        : isFraudRejected 
        ? 'Drizzle executes a database transaction ROLLBACK, resetting balances to pre-transaction states.' 
        : 'Drizzle commits mutations to PostgreSQL, completing balance transfer safely.',
      why: useKafka
        ? 'Ensures transactional database safety is enforced asynchronously on the consumer side.'
        : 'Ensures relational databases are either updated completely or not at all, maintaining transaction integrity.',
      without: useKafka
        ? 'The database is bypassed and updates are lost, causing financial data leakage.'
        : 'A failed transaction leaves states half-written, leading to severe financial balance leaks.'
    }
  ];


  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12 text-slate-900">
      
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200 p-6 rounded-xl shadow-sm max-w-4xl mx-auto w-full">
        <div className="space-y-1.5">
          <div className="flex items-center space-x-2.5">
            <Zap className="w-5.5 h-5.5 text-sky-600" />
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">Transaction Debugger</h2>
          </div>
          <p className="text-sm text-slate-500">
            Submit a real banking transaction to observe row locks, feature generation, ML inference, and ACID balance mutations live.
          </p>
        </div>

        <button
          onClick={runAutomatedDemo}
          disabled={loading}
          className="inline-flex items-center space-x-2 px-4.5 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-sm shadow-sm transition-all active:scale-95 disabled:opacity-50"
        >
          <Play className="w-4 h-4 fill-current text-slate-505" />
          <span>Run Walkthrough</span>
        </button>
      </div>

      {/* Processing Pipeline Mode Switcher */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm max-w-4xl mx-auto w-full space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900 flex items-center space-x-2">
              <Cpu className="w-5 h-5 text-indigo-600" />
              <span>Processing Pipeline Mode</span>
            </h3>
            <p className="text-xs text-slate-505">
              Switch between Direct HTTP-to-IPC execution and Kafka asynchronous message decoupling.
            </p>
          </div>
          
          <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200">
            <button
              onClick={() => togglePipelineConfig(false)}
              className={`px-4 py-1.5 rounded-md text-xs font-semibold font-mono tracking-wider transition-all ${
                !useKafka
                  ? 'bg-white text-slate-900 shadow-sm border border-slate-200'
                  : 'text-slate-550 hover:text-slate-900'
              }`}
            >
              DIRECT (IPC)
            </button>
            <button
              onClick={() => togglePipelineConfig(true)}
              className={`px-4 py-1.5 rounded-md text-xs font-semibold font-mono tracking-wider transition-all ${
                useKafka
                  ? 'bg-indigo-600 text-white shadow-sm border border-indigo-700'
                  : 'text-slate-550 hover:text-indigo-600'
              }`}
            >
              KAFKA PIPELINE
            </button>
          </div>
        </div>

        {useKafka && (
          <div className="border-t border-slate-100 pt-4 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-4 font-mono text-xs text-slate-600">
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                <span className="text-[10px] text-slate-400 block">Produced</span>
                <span className="text-base font-bold text-slate-900">{kafkaMetrics.produced}</span>
              </div>
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                <span className="text-[10px] text-slate-400 block">Consumed</span>
                <span className="text-base font-bold text-slate-900">{kafkaMetrics.consumed}</span>
              </div>
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                <span className="text-[10px] text-slate-400 block">Lag</span>
                <span className={`text-base font-bold ${kafkaMetrics.kafkaLag > 0 ? 'text-amber-600' : 'text-slate-900'}`}>
                  {kafkaMetrics.kafkaLag}
                </span>
              </div>
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                <span className="text-[10px] text-slate-400 block">Rate (tx/s)</span>
                <span className="text-base font-bold text-slate-900">{kafkaMetrics.processingRate}</span>
              </div>
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 col-span-2 sm:col-span-1">
                <span className="text-[10px] text-slate-400 block">Avg ML Latency</span>
                <span className="text-base font-bold text-slate-900">{kafkaMetrics.avgLatencyMs} ms</span>
              </div>
            </div>

            {/* Kafka Stream Logs Terminal */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-slate-700 block uppercase tracking-wider font-mono">Live Kafka Telemetry Stream</span>
              <div className="bg-slate-950 text-slate-100 font-mono text-xs p-4 rounded-lg h-36 overflow-y-auto space-y-1.5 shadow-inner border border-slate-800">
                {kafkaLogs.length === 0 ? (
                  <span className="text-slate-550 italic">Awaiting transaction stream...</span>
                ) : (
                  kafkaLogs.map((log, idx) => (
                    <div key={idx} className={log.includes('PRODUCED') ? 'text-sky-400' : log.includes('CONSUMED') ? 'text-amber-400' : log.includes('PREDICTED') ? 'text-emerald-400' : 'text-rose-450'}>
                      {log}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Account Manager container (constrained) */}
      <div className="max-w-4xl mx-auto w-full">
        <AccountManager />
      </div>

      {/* Preset Scenarios Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4.5 shadow-sm max-w-4xl mx-auto w-full">
        <div className="flex items-center justify-between">
          <span className="text-sm font-mono font-bold text-slate-800 uppercase flex items-center space-x-2">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <span>Preset Engineering Scenarios</span>
          </span>
          <span className="text-xs text-slate-400 font-mono">Select a preset scenario</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4">
          {scenarios.map((sc) => {
            const isSelected = selectedScenario === sc.id;
            return (
              <button
                key={sc.id}
                onClick={() => applyScenario(sc)}
                className={`p-4 rounded-lg border text-left transition-all flex flex-col justify-between space-y-2.5 ${
                  isSelected
                    ? 'bg-sky-50 border-sky-500 text-slate-900 shadow-sm ring-1 ring-sky-500'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100 hover:border-slate-300'
                }`}
              >
                <div className="space-y-1.5">
                  <span className={`text-[10px] font-mono px-2 py-0.5 rounded border ${sc.badgeColor}`}>
                    {sc.badge}
                  </span>
                  <p className="text-sm font-bold text-slate-900 pt-1.5 leading-tight">{sc.title}</p>
                </div>
                <p className="text-xs text-slate-455 leading-normal">{sc.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Execute Transaction Input Form */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6 shadow-sm max-w-4xl mx-auto w-full">
        <div className="border-b border-slate-100 pb-4">
          <h3 className="text-base font-bold text-slate-900">1. Transaction Input Parameters</h3>
          <p className="text-xs text-slate-455 font-mono">POST /api/v1/transactions/{type.toLowerCase().replace('_', '-')}</p>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-6 items-end">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Transaction Type</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full bg-white border border-slate-300 rounded-lg px-4 py-2 text-sm text-slate-900 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 font-mono shadow-sm"
            >
              <option value="TRANSFER">TRANSFER (P2P)</option>
              <option value="PAYMENT">PAYMENT (Merchant)</option>
              <option value="CASH_IN">CASH_IN (Deposit)</option>
              <option value="CASH_OUT">CASH_OUT (ATM)</option>
              <option value="DEBIT">DEBIT (Direct Debit)</option>
            </select>
          </div>

          {type === 'TRANSFER' && (
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Receiver Account Number</label>
              <input
                type="text"
                value={receiverAccountNumber}
                onChange={(e) => setReceiverAccountNumber(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-lg px-4 py-2 text-sm text-slate-900 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 font-mono shadow-sm"
                required
              />
            </div>
          )}

          {type === 'PAYMENT' && (
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Merchant Identifier</label>
              <input
                type="text"
                value={merchantId}
                onChange={(e) => setMerchantId(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-lg px-4 py-2 text-sm text-slate-900 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 font-mono shadow-sm"
                required
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Amount ($)</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full bg-white border border-slate-300 rounded-lg px-4 py-2 text-sm text-slate-900 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 font-mono shadow-sm"
              required
            />
          </div>

          <div className="md:col-span-3 pt-4">
            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex justify-center items-center space-x-2 px-5 py-3 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold text-sm transition-all shadow-md shadow-sky-600/10 active:scale-95 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>{loading ? 'Processing Transaction Pipeline...' : 'Submit Transaction to Backend'}</span>
            </button>
          </div>
        </form>
      </div>

      <div className="flex justify-center text-slate-300 font-mono text-xl">↓</div>

      {/* Transaction Lifecycle Section */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6 shadow-sm max-w-4xl mx-auto w-full">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <h3 className="text-base font-bold text-slate-900 flex items-center space-x-2">
            <Layers className="w-5 h-5 text-sky-600" />
            <span>2. Backend Execution Lifecycle</span>
          </h3>
          {loading && (
            <span className="text-xs font-mono text-sky-600 flex items-center space-x-2 font-medium">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-500 animate-ping"></span>
              <span>Running Stage {currentStage}...</span>
            </span>
          )}
        </div>

        {/* Vertical timeline */}
        <div className="relative pl-8 space-y-6">
          <div className="absolute left-3 top-2.5 bottom-2.5 w-0.5 bg-slate-200"></div>

          {timelineStages.map((stage) => {
            const isCompleted = currentStage > stage.id || (currentStage === 6 && (executionResult || errorResult));
            const isActive = currentStage === stage.id;
            const isExpanded = expandedStage === stage.id;

            return (
              <div key={stage.id} className="relative space-y-2">
                
                {/* Timeline node dot */}
                <div className={`absolute -left-[27px] top-1.5 w-3.5 h-3.5 rounded-full border-2 transition-all duration-300 ${
                  isCompleted 
                    ? 'bg-emerald-500 border-emerald-500' 
                    : isActive 
                    ? 'bg-sky-500 border-sky-500 ring-4 ring-sky-100' 
                    : 'bg-white border-slate-300'
                }`}></div>

                {/* Stage header bar */}
                <button
                  type="button"
                  disabled={currentStage === 0}
                  onClick={() => setExpandedStage(isExpanded ? null : stage.id)}
                  className={`w-full flex items-center justify-between text-left p-4 rounded-lg border transition-all text-sm sm:text-base ${
                    isActive 
                      ? 'bg-sky-50 border-sky-400 text-sky-900 shadow-sm' 
                      : isCompleted 
                      ? 'bg-slate-50 border-slate-200 text-slate-800' 
                      : 'bg-slate-50/50 border-slate-100 text-slate-400'
                  }`}
                >
                  <div className="flex items-center space-x-3.5">
                    <span className="font-mono font-bold text-slate-400">0{stage.id}</span>
                    <span className="font-semibold">{stage.name}</span>
                  </div>
                  
                  <div className="flex items-center space-x-2.5 font-mono text-xs text-slate-400">
                    <span>{stage.subtitle}</span>
                    {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </div>
                </button>

                {/* Expanded progressive disclosure details */}
                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="ml-2 mr-2 p-4 bg-slate-50 border-l-2 border-sky-500 rounded-r-md text-sm text-slate-650 space-y-3 leading-relaxed">
                        <div>
                          <strong className="block text-slate-800 text-xs uppercase tracking-wider font-mono mb-1">What Happened</strong>
                          <p>{stage.what}</p>
                        </div>
                        <div>
                          <strong className="block text-slate-800 text-xs uppercase tracking-wider font-mono mb-1">Why It Exists</strong>
                          <p>{stage.why}</p>
                        </div>
                        <div>
                          <strong className="block text-slate-800 text-xs uppercase tracking-wider font-mono mb-1">What could go wrong without it</strong>
                          <p className="text-rose-600">{stage.without}</p>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

              </div>
            );
          })}
        </div>
        <p className="text-xs text-slate-400 font-mono italic">Click any stage during or after execution to inspect details</p>
      </div>

      {(executionResult || errorResult) && (
        <>
          <div className="flex justify-center text-slate-300 font-mono text-xl">↓</div>

          {/* 3. Final Result Panel */}
          <div className="space-y-8 max-w-4xl mx-auto w-full">
            <h3 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-3">
              3. Final Execution Result
            </h3>

            {executionResult && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
                
                {/* Risk Outcome */}
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6 shadow-sm">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                    <div className="flex items-center space-x-3">
                      <ShieldCheck className="w-6 h-6 text-emerald-600" />
                      <div>
                        <h4 className="text-sm font-semibold text-slate-950">Risk Decision Outcomes</h4>
                        <p className="text-xs text-slate-400 font-mono">Ref ID: {executionResult.data?.reference}</p>
                      </div>
                    </div>
                    <span className={`px-3 py-1 rounded text-xs font-mono font-bold uppercase border ${
                      executionResult.data?.decision === 'APPROVE'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : executionResult.data?.decision === 'REVIEW'
                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                        : executionResult.data?.decision === 'PROCESSING'
                        ? 'bg-indigo-50 text-indigo-700 border-indigo-200 animate-pulse'
                        : 'bg-rose-50 text-rose-700 border-rose-200'
                    }`}>
                      {executionResult.data?.decision || 'APPROVED'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-xs sm:text-sm font-mono">
                    <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
                      <span className="text-xs text-slate-400 block mb-1">Fraud Probability</span>
                      <span className="text-xl font-bold text-sky-600">
                        {executionResult.data?.kafkaMode ? 'QUEUED' : (fraudProbability !== null ? fraudProbability : '0.08')}
                      </span>
                    </div>
                    <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
                      <span className="text-xs text-slate-400 block mb-1">Python Inference</span>
                      <span className="text-xl font-bold text-emerald-600">
                        {executionResult.data?.kafkaMode ? 'ASYNC (Worker)' : `${predictionLatency || 31} ms`}
                      </span>
                    </div>
                    <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
                      <span className="text-xs text-slate-400 block mb-1">Total Pipeline</span>
                      <span className="text-xl font-bold text-indigo-600">
                        {executionResult.data?.kafkaMode ? `${totalLatency || 4} ms (Ingested)` : `${totalLatency || 45} ms`}
                      </span>
                    </div>
                  </div>

                  {/* Balance Mutations */}
                  {executionResult.data?.balances && (
                    <div className="bg-slate-50 p-5 rounded-lg border border-slate-200 space-y-4 font-mono text-sm">
                      <div className="flex items-center justify-between text-slate-700 border-b border-slate-250 pb-3">
                        <span className="flex items-center space-x-2 font-semibold">
                          <Database className="w-5 h-5 text-indigo-600" />
                          <span>PostgreSQL Balance Mutations</span>
                        </span>
                        <span className={`font-bold text-xs ${executionResult.data?.kafkaMode ? 'text-amber-600' : 'text-emerald-700'}`}>
                          {executionResult.data?.kafkaMode ? 'QUEUED FOR ASYNC UPDATE' : 'COMMITTED'}
                        </span>
                      </div>


                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                        <div className="p-4 bg-white rounded-lg border border-slate-200 space-y-1.5">
                          <span className="text-xs text-slate-400">Sender Account Balance</span>
                          <div className="flex items-center space-x-3 text-slate-900 font-bold text-base">
                            <span className="text-slate-400">${executionResult.data.balances.senderOldBalance}</span>
                            <ArrowRight className="w-4 h-4 text-slate-300" />
                            <span className="text-emerald-600">${executionResult.data.balances.senderNewBalance}</span>
                          </div>
                        </div>

                        {type === 'TRANSFER' && executionResult.data.balances.receiverOldBalance && (
                          <div className="p-4 bg-white rounded-lg border border-slate-200 space-y-1.5">
                            <span className="text-xs text-slate-400">Receiver Account Balance</span>
                            <div className="flex items-center space-x-3 text-slate-900 font-bold text-base">
                              <span className="text-slate-400">${executionResult.data.balances.receiverOldBalance}</span>
                              <ArrowRight className="w-4 h-4 text-slate-300" />
                              <span className="text-emerald-600">${executionResult.data.balances.receiverNewBalance}</span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Features inspect */}
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4.5 shadow-sm">
                  <h4 className="text-sm font-semibold text-slate-950 flex items-center space-x-2 border-b border-slate-100 pb-3">
                    <Cpu className="w-5 h-5 text-purple-600" />
                    <span>In-Memory 11-Feature Vector</span>
                  </h4>
                  
                  <div className="bg-slate-50 p-5 rounded-lg border border-slate-200 font-mono text-xs text-slate-600 grid grid-cols-2 sm:grid-cols-3 gap-4">
                    <div>amount: <span className="text-sky-600 font-semibold">${amount}</span></div>
                    <div>oldbalanceOrg: <span className="text-sky-600 font-semibold">${executionResult.data?.balances?.senderOldBalance || '1000.00'}</span></div>
                    <div>newbalanceOrig: <span className="text-sky-600 font-semibold">${executionResult.data?.balances?.senderNewBalance || (1000 - Number(amount)).toFixed(2)}</span></div>
                    <div>oldbalanceDest: <span className="text-sky-600 font-semibold">${executionResult.data?.balances?.receiverOldBalance || '500.00'}</span></div>
                    <div>newbalanceDest: <span className="text-sky-600 font-semibold">${executionResult.data?.balances?.receiverNewBalance || (500 + Number(amount)).toFixed(2)}</span></div>
                    <div>sender_balance_change: <span className="text-emerald-600 font-semibold">${amount}</span></div>
                    <div>receiver_balance_change: <span className="text-emerald-600 font-semibold">${amount}</span></div>
                    <div>type_{type}: <span className="text-indigo-600 font-semibold">1</span></div>
                  </div>
                </div>

                {/* Raw response */}
                <CodeBlock
                  title={`Backend HTTP Response Payload [${executionResult.requestId || 'req_tx'}]`}
                  data={executionResult}
                  requestId={executionResult.requestId}
                />
              </motion.div>
            )}

            {errorResult && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
                
                {/* Fraud Rejection Details */}
                <div className="bg-rose-50 border border-rose-250 rounded-xl p-6 space-y-4 shadow-sm">
                  <div className="flex items-center justify-between border-b border-rose-100 pb-3">
                    <div className="flex items-center space-x-2.5 text-rose-800 font-bold text-xs uppercase font-mono tracking-wider">
                      <AlertTriangle className="w-5.5 h-5.5 text-rose-600" />
                      <span>{errorResult.error?.title || 'Transaction Rejected'}</span>
                    </div>
                    <span className="px-3 py-1 rounded text-xs font-mono font-bold bg-rose-100 text-rose-850 border border-rose-200">
                      HTTP {errorResult.error?.code === 'FRAUD_REJECTED' ? '422' : '400'}
                    </span>
                  </div>
                  <p className="text-sm text-rose-700 leading-relaxed">{errorResult.error?.detail}</p>

                  {errorResult.error?.code === 'FRAUD_REJECTED' && (
                    <div className="p-4 bg-white rounded-lg border border-rose-250 font-mono text-xs text-slate-650 space-y-3">
                      <div className="flex items-center justify-between text-rose-800 font-bold border-b border-slate-100 pb-2 uppercase tracking-wider">
                        <span>ACID Rollback Enforcement</span>
                        <span className="text-emerald-700">BALANCE RESTORED</span>
                      </div>
                      <p className="leading-relaxed">
                        The XGBoost classifier flagged high fraud risk (probability: <strong className="text-rose-600">{fraudProbability || '0.9850'}</strong>). The atomic transaction executed a database ROLLBACK, restoring balances to pre-transaction states.
                      </p>
                    </div>
                  )}
                </div>

                <CodeBlock
                  title="RFC 7807 Error Response Payload"
                  data={errorResult}
                  requestId={errorResult.requestId}
                />
              </motion.div>
            )}
          </div>
        </>
      )}

    </div>
  );
};
