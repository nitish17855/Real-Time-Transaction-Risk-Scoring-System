import React, { useState, useEffect } from 'react';
import { apiClient } from '../api/client';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play,
  Square,
  Upload,
  AlertTriangle,
  CheckCircle,
  Database,
  ShieldAlert,
  Cpu,
  Activity,
  Clock,
  FileSpreadsheet,
  AlertCircle,
  TrendingUp,
} from 'lucide-react';

export const StressTest = () => {
  const [datasetType, setDatasetType] = useState('demo'); // 'demo' | 'upload'
  const [rate, setRate] = useState(100); // 10, 50, 100, 250, 500
  const [duration, setDuration] = useState(30); // 10, 30, 60, 120
  
  // Pipeline Architecture Switcher
  const [useKafka, setUseKafka] = useState(false);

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

  useEffect(() => {
    fetchPipelineConfig();
  }, []);

  
  // CSV upload state
  const [csvFile, setCsvFile] = useState(null);
  const [validationResult, setValidationResult] = useState(null); // { compatible: boolean, missing: string[], present: string[] }
  const [parsedData, setParsedData] = useState([]);
  
  // Simulation execution state
  const [simulationStatus, setSimulationStatus] = useState('idle'); // 'idle' | 'running' | 'completed'
  const [stats, setStats] = useState({
    status: 'idle',
    rate: 0,
    duration: 0,
    totalTransactions: 0,
    sentTransactions: 0,
    successCount: 0,
    fraudCount: 0,
    errorCount: 0,
    avgLatencyMs: 0,
    latencySum: 0,
    startTime: null,
    endTime: null,
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isDragOver, setIsDragOver] = useState(false);
  
  // Custom in-memory client side streams
  const [inMemoryLogs, setInMemoryLogs] = useState([]);
  const [blockedLogs, setBlockedLogs] = useState([]);

  // Required columns dictionary for human readable validation mapping
  const requiredColumns = {
    step: 'Time / Step',
    type: 'Transaction Type',
    amount: 'Amount',
    oldbalanceOrg: 'Sender Old Balance',
    newbalanceOrig: 'Sender New Balance',
    oldbalanceDest: 'Recipient Old Balance',
    newbalanceDest: 'Recipient New Balance',
  };

  // Poll status when simulation is running
  useEffect(() => {
    let timer;
    if (simulationStatus === 'running') {
      timer = setInterval(async () => {
        try {
          const res = await apiClient.get('/api/v1/stress-test/status');
          const data = res.data.data;
          setStats(data);

          // Append new transactions to streams in real-time
          if (data.recentTransactions && data.recentTransactions.length > 0) {
            setInMemoryLogs((prev) => {
              const existingRefs = new Set(prev.map((tx) => tx.reference));
              const newTxs = data.recentTransactions.filter((tx) => !existingRefs.has(tx.reference));
              return [...newTxs, ...prev].slice(0, 100);
            });

            setBlockedLogs((prev) => {
              const existingRefs = new Set(prev.map((tx) => tx.reference));
              const newBlocked = data.recentTransactions.filter(
                (tx) => tx.decision === 'REJECT' && !existingRefs.has(tx.reference)
              );
              return [...newBlocked, ...prev].slice(0, 50);
            });
          }

          if (data.status !== 'running') {
            setSimulationStatus(data.status);
            clearInterval(timer);
          }
        } catch (err) {
          console.error('Error polling simulation status:', err);
        }
      }, 500);
    }
    return () => clearInterval(timer);
  }, [simulationStatus]);

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      // stop simulation if component unmounts to prevent dangling loops
      if (simulationStatus === 'running') {
        apiClient.post('/api/v1/stress-test/stop').catch(() => {});
      }
    };
  }, []);

  const handleStartSimulation = async () => {
    try {
      setLoading(true);
      setError(null);
      setInMemoryLogs([]);
      setBlockedLogs([]);

      const payload = {
        rate: Number(rate),
        duration: Number(duration),
      };

      if (datasetType === 'upload') {
        if (!validationResult || !validationResult.compatible) {
          setError('Please upload a compatible CSV dataset before starting.');
          setLoading(false);
          return;
        }
        payload.customData = parsedData;
      }

      const res = await apiClient.post('/api/v1/stress-test/start', payload);
      setStats(res.data.data);
      setSimulationStatus('running');
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Failed to start simulation.');
    } finally {
      setLoading(false);
    }
  };

  const handleStopSimulation = async () => {
    try {
      setLoading(true);
      const res = await apiClient.post('/api/v1/stress-test/stop');
      setStats(res.data.data);
      setSimulationStatus('completed');
    } catch (err) {
      setError(err.message || 'Failed to stop simulation.');
    } finally {
      setLoading(false);
    }
  };

  // CSV Parsing and Validation
  const processCSVText = (text) => {
    try {
      const lines = text.split('\n').map((line) => line.trim()).filter((line) => line.length > 0);
      if (lines.length < 2) {
        throw new Error('CSV file is empty or missing data rows.');
      }

      // Parse headers (strip quotes, lowercase)
      const headers = lines[0]
        .split(',')
        .map((h) => h.replace(/['"]+/g, '').trim());

      const present = [];
      const missing = [];

      Object.keys(requiredColumns).forEach((col) => {
        // match case insensitively or with spaces
        const match = headers.find(
          (h) => h.toLowerCase() === col.toLowerCase() || 
                 (col === 'step' && h.toLowerCase() === 'time')
        );
        if (match) {
          present.push(col);
        } else {
          missing.push(col);
        }
      });

      const compatible = missing.length === 0;

      if (!compatible) {
        setValidationResult({ compatible: false, missing, present });
        setParsedData([]);
        return;
      }

      // Parse records (limit to 15,000 max for memory protection)
      const records = [];
      const maxRows = Math.min(lines.length, 15000);

      for (let i = 1; i < maxRows; i++) {
        const values = lines[i].split(',').map((v) => v.replace(/['"]+/g, '').trim());
        const row = {};
        
        headers.forEach((header, idx) => {
          let mappedKey = header.toLowerCase();
          if (mappedKey === 'time') mappedKey = 'step';

          // only grab required keys
          if (Object.keys(requiredColumns).includes(mappedKey)) {
            const val = values[idx];
            // Parse numbers if applicable
            if (mappedKey === 'type') {
              row[mappedKey] = String(val).toUpperCase();
            } else {
              row[mappedKey] = Number(val) || 0;
            }
          }
        });

        records.push(row);
      }

      setValidationResult({ compatible: true, missing: [], present });
      setParsedData(records);
    } catch (err) {
      setValidationResult({ compatible: false, missing: Object.keys(requiredColumns), present: [] });
      setError(`CSV Parsing failed: ${err.message}`);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setCsvFile(file);
      setError(null);
      const reader = new FileReader();
      reader.onload = (event) => {
        processCSVText(event.target.result);
      };
      reader.readAsText(file);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file && file.name.endsWith('.csv')) {
      setCsvFile(file);
      setError(null);
      const reader = new FileReader();
      reader.onload = (event) => {
        processCSVText(event.target.result);
      };
      reader.readAsText(file);
    } else {
      setError('Please upload a valid CSV file.');
    }
  };

  const percentComplete = stats.totalTransactions > 0
    ? Math.round((stats.sentTransactions / stats.totalTransactions) * 100)
    : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 text-slate-900">
      
      {/* Title Header */}
      <div className="bg-gradient-to-r from-slate-900 via-sky-900 to-slate-900 border border-slate-800 p-6 rounded-xl shadow-lg text-white">
        <div className="flex items-center space-x-3">
          <Activity className="w-8 h-8 text-sky-400 animate-pulse" />
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Fraud Detection Stress Test</h2>
            <p className="text-xs text-sky-200/70 font-mono mt-1">
              Load Generator & Throughput Rate Simulator • Live Inference Metrics
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Settings Panel */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-6">
          <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider font-mono">
            Simulation Control Panel
          </h3>

          <div className="space-y-4">

            {/* Pipeline Architecture */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 font-mono">
                Pipeline Architecture
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => togglePipelineConfig(false)}
                  disabled={simulationStatus === 'running'}
                  className={`px-3 py-2 text-xs font-mono font-semibold rounded-lg border text-center transition-all ${
                    !useKafka
                      ? 'border-sky-500 bg-sky-50 text-sky-700 ring-2 ring-sky-500/20'
                      : 'border-slate-200 text-slate-650 hover:bg-slate-50'
                  } disabled:opacity-50`}
                >
                  DIRECT HTTP
                </button>
                <button
                  type="button"
                  onClick={() => togglePipelineConfig(true)}
                  disabled={simulationStatus === 'running'}
                  className={`px-3 py-2 text-xs font-mono font-semibold rounded-lg border text-center transition-all ${
                    useKafka
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-500/20'
                      : 'border-slate-200 text-slate-655 hover:bg-slate-50'
                  } disabled:opacity-50`}
                >
                  KAFKA PIPELINE
                </button>
              </div>
            </div>

            {/* Dataset Selection */}
            <div>

              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 font-mono">
                Dataset Source
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setDatasetType('demo');
                    setError(null);
                  }}
                  disabled={simulationStatus === 'running'}
                  className={`flex flex-col items-center justify-center p-3 rounded-lg border text-center transition-all ${
                    datasetType === 'demo'
                      ? 'border-sky-500 bg-sky-50 text-sky-700 ring-2 ring-sky-500/20'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  } disabled:opacity-50`}
                >
                  <Database className="w-5 h-5 mb-1 text-sky-600" />
                  <span className="text-xs font-semibold">Demo Dataset</span>
                  <span className="text-[10px] text-slate-400 mt-0.5">PaySim Simulator</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setDatasetType('upload');
                    setError(null);
                  }}
                  disabled={simulationStatus === 'running'}
                  className={`flex flex-col items-center justify-center p-3 rounded-lg border text-center transition-all ${
                    datasetType === 'upload'
                      ? 'border-sky-500 bg-sky-50 text-sky-700 ring-2 ring-sky-500/20'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  } disabled:opacity-50`}
                >
                  <Upload className="w-5 h-5 mb-1 text-sky-600" />
                  <span className="text-xs font-semibold">Upload CSV</span>
                  <span className="text-[10px] text-slate-400 mt-0.5">Custom Transactions</span>
                </button>
              </div>
            </div>

            {/* Custom CSV Upload Drag & Drop Area */}
            {datasetType === 'upload' && (
              <div className="space-y-3">
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  className={`border-2 border-dashed rounded-lg p-5 text-center transition-colors ${
                    isDragOver ? 'border-sky-500 bg-sky-50/50' : 'border-slate-300 hover:border-sky-400 bg-slate-50/30'
                  } ${simulationStatus === 'running' ? 'opacity-50 pointer-events-none' : ''}`}
                >
                  <input
                    type="file"
                    id="csvFileInput"
                    accept=".csv"
                    onChange={handleFileChange}
                    className="hidden"
                    disabled={simulationStatus === 'running'}
                  />
                  <label htmlFor="csvFileInput" className="cursor-pointer flex flex-col items-center space-y-2">
                    <FileSpreadsheet className="w-8 h-8 text-slate-400" />
                    <span className="text-xs font-medium text-slate-600">
                      {csvFile ? csvFile.name : 'Drop CSV here or click to browse'}
                    </span>
                    <span className="text-[10px] text-slate-400">CSV must contain the features required by the model</span>
                  </label>
                </div>

                {/* Validation Columns Checklist */}
                <div className="border border-slate-100 rounded-lg p-3.5 bg-slate-50/50 space-y-3">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block font-mono">
                    Required Columns Checklist
                  </span>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-[10px] text-slate-600">
                    {Object.entries(requiredColumns).map(([key, label]) => {
                      const isPresent = validationResult?.present.includes(key);
                      return (
                        <div key={key} className="flex items-center space-x-1.5">
                          {isPresent ? (
                            <span className="text-emerald-600 font-bold">✓</span>
                          ) : (
                            <span className="text-rose-500 font-bold">✗</span>
                          )}
                          <span className={isPresent ? 'text-slate-700' : 'text-slate-400 line-through'}>
                            {label}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Compatibility Status Banner */}
                  {validationResult && (
                    <div
                      className={`text-xs px-3 py-2 rounded-md font-medium border flex items-center space-x-2 ${
                        validationResult.compatible
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-rose-50 text-rose-800 border-rose-200'
                      }`}
                    >
                      {validationResult.compatible ? (
                        <>
                          <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                          <span>✓ Dataset compatible ({parsedData.length} records parsed)</span>
                        </>
                      ) : (
                        <>
                          <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                          <div className="flex-1">
                            <span className="font-bold">❌ Dataset incompatible</span>
                            <p className="text-[10px] text-rose-600 mt-0.5">
                              Missing columns: {validationResult.missing.map((k) => requiredColumns[k]).join(', ')}
                            </p>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Traffic Rate Setting */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 font-mono">
                Traffic Rate (throughput)
              </label>
              <select
                value={rate}
                onChange={(e) => setRate(Number(e.target.value))}
                disabled={simulationStatus === 'running'}
                className="w-full text-sm border-slate-200 bg-white rounded-lg shadow-sm focus:border-sky-500 focus:ring-sky-500 disabled:opacity-50"
              >
                <option value={10}>10 transactions/sec</option>
                <option value={50}>50 transactions/sec</option>
                <option value={100}>100 transactions/sec</option>
                <option value={250}>250 transactions/sec</option>
                <option value={500}>500 transactions/sec</option>
              </select>
            </div>

            {/* Duration Setting */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 font-mono">
                Simulation Duration
              </label>
              <select
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                disabled={simulationStatus === 'running'}
                className="w-full text-sm border-slate-200 bg-white rounded-lg shadow-sm focus:border-sky-500 focus:ring-sky-500 disabled:opacity-50"
              >
                <option value={10}>10 seconds</option>
                <option value={30}>30 seconds</option>
                <option value={60}>60 seconds</option>
                <option value={120}>120 seconds</option>
              </select>
            </div>

            {/* Trigger Button */}
            <div className="pt-2">
              {simulationStatus === 'running' ? (
                <button
                  type="button"
                  onClick={handleStopSimulation}
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center space-x-2 px-4 py-3 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold transition-all shadow-sm active:scale-98 disabled:opacity-50"
                >
                  <Square className="w-4 h-4 fill-current" />
                  <span>Stop Simulation</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStartSimulation}
                  disabled={loading || (datasetType === 'upload' && (!validationResult || !validationResult.compatible))}
                  className="w-full inline-flex items-center justify-center space-x-2 px-4 py-3 rounded-lg border border-sky-600 bg-sky-600 hover:bg-sky-700 text-white font-bold transition-all shadow-sm hover:shadow-md active:scale-98 disabled:opacity-50 disabled:bg-slate-300 disabled:border-slate-300 disabled:shadow-none"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Start Simulation</span>
                </button>
              )}
            </div>

            {/* Error Banner */}
            {error && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-lg text-xs flex items-start space-x-2">
                <AlertTriangle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

          </div>
        </div>

        {/* Right Column: Live Metrics Dashboard */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Progress Card */}
          {simulationStatus !== 'idle' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-3.5">
              <div className="flex items-center justify-between text-xs font-bold font-mono">
                <span className={simulationStatus === 'running' ? 'text-sky-600 animate-pulse' : 'text-emerald-700'}>
                  SIMULATION {simulationStatus.toUpperCase()}
                </span>
                <span className="text-slate-500">
                  {stats.sentTransactions} / {stats.totalTransactions} transactions
                </span>
              </div>

              {/* Progress Bar */}
              <div className="w-full bg-slate-100 rounded-full h-3.5 overflow-hidden border border-slate-200">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    simulationStatus === 'running' ? 'bg-gradient-to-r from-sky-400 to-sky-600' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${percentComplete}%` }}
                ></div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono">
                <span>Progress: {percentComplete}%</span>
                <span>
                  {simulationStatus === 'running' && stats.startTime
                    ? `Time elapsed: ${Math.round((Date.now() - stats.startTime) / 1000)}s / ${stats.duration}s`
                    : stats.endTime && stats.startTime
                    ? `Total duration: ${Math.round((stats.endTime - stats.startTime) / 1000)}s`
                    : ''}
                </span>
              </div>
            </div>
          )}

          {/* Stats Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-6">
            
            {/* Throughput */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-2">
              <div className="flex items-center space-x-1.5 text-slate-400">
                <TrendingUp className="w-4 h-4" />
                <span className="text-[10px] font-bold uppercase tracking-wider font-mono">Throughput</span>
              </div>
              <p className="text-2xl font-bold tracking-tight text-slate-800 font-mono">
                {simulationStatus === 'running' ? `${stats.rate} / s` : '0 / s'}
              </p>
              <span className="text-[10px] text-slate-400 block font-mono">Target Rate Limit</span>
            </div>

            {/* Average Latency */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-2">
              <div className="flex items-center space-x-1.5 text-slate-400">
                <Clock className="w-4 h-4" />
                <span className="text-[10px] font-bold uppercase tracking-wider font-mono">Avg Latency</span>
              </div>
              <p className="text-2xl font-bold tracking-tight text-slate-800 font-mono">
                {stats.avgLatencyMs || '—'} <span className="text-xs text-slate-400">ms</span>
              </p>
              <span className="text-[10px] text-slate-400 block font-mono">Roundtrip Time</span>
            </div>

            {/* Processed Count */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-2">
              <div className="flex items-center space-x-1.5 text-slate-400">
                <Cpu className="w-4 h-4" />
                <span className="text-[10px] font-bold uppercase tracking-wider font-mono">Total Sent</span>
              </div>
              <p className="text-2xl font-bold tracking-tight text-slate-800 font-mono">
                {stats.sentTransactions.toLocaleString()}
              </p>
              <span className="text-[10px] text-slate-400 block font-mono">HTTP POST Ingested</span>
            </div>

            {/* Success Counts */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-2">
              <div className="flex items-center space-x-1.5 text-emerald-500">
                <CheckCircle className="w-4 h-4 text-emerald-600" />
                <span className="text-[10px] font-bold uppercase tracking-wider font-mono text-slate-400">Approved</span>
              </div>
              <p className="text-2xl font-bold tracking-tight text-emerald-700 font-mono">
                {stats.successCount.toLocaleString()}
              </p>
              <span className="text-[10px] text-slate-400 block font-mono">Legit Predictions</span>
            </div>

            {/* Fraud Detections */}
            <div className={`border rounded-xl p-5 shadow-sm space-y-2 transition-all ${
              stats.fraudCount > 0 ? 'bg-rose-50/50 border-rose-200' : 'bg-white border-slate-200'
            }`}>
              <div className="flex items-center space-x-1.5 text-rose-500">
                <ShieldAlert className="w-4 h-4 text-rose-600" />
                <span className="text-[10px] font-bold uppercase tracking-wider font-mono text-slate-400">Blocked Fraud</span>
              </div>
              <p className={`text-2xl font-bold tracking-tight font-mono ${
                stats.fraudCount > 0 ? 'text-rose-700' : 'text-slate-800'
              }`}>
                {stats.fraudCount.toLocaleString()}
              </p>
              <span className="text-[10px] text-slate-400 block font-mono">REJECT Decisions</span>
            </div>

            {/* System Errors / HTTP Errors Breakdown */}
            <div className={`border rounded-xl p-5 shadow-sm space-y-3 transition-all ${
              stats.errorCount > 0 ? 'bg-amber-50/50 border-amber-200' : 'bg-white border-slate-200'
            }`}>
              <div className="flex items-center justify-between text-amber-500">
                <div className="flex items-center space-x-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  <span className="text-[10px] font-bold uppercase tracking-wider font-mono text-slate-400">HTTP Errors</span>
                </div>
                <span className="text-[10px] text-amber-700 font-mono font-bold">
                  {stats.errorCount.toLocaleString()} total
                </span>
              </div>

              {stats.errorCount > 0 ? (
                <div className="space-y-1.5 pt-2 border-t border-amber-200/50 font-mono text-[10px] text-amber-900 max-h-[85px] overflow-y-auto pr-0.5">
                  {Object.entries(stats.errorBreakdown || {}).map(([key, count]) => (
                    <div key={key} className="flex justify-between items-center">
                      <span className="truncate pr-2">{key}</span>
                      <span className="font-bold flex-shrink-0">{count.toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-slate-400 text-xs font-mono pt-1">
                  No failed HTTP requests.
                </div>
              )}
            </div>

          </div>

          {/* Dual Real-Time Transaction Streams */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Stream 1: Ingested Transaction Stream (Live Feed) */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4 flex flex-col h-[400px]">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 flex-shrink-0">
                <div className="flex items-center space-x-2">
                  <Activity className="w-4 h-4 text-sky-600" />
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider font-mono">
                    Ingested Transactions (All Live Feed)
                  </h3>
                </div>
                <span className="text-[9px] font-bold text-sky-600 font-mono bg-sky-50 px-2 py-0.5 rounded border border-sky-100 uppercase">
                  {simulationStatus === 'running' ? 'Streaming' : 'Idle'}
                </span>
              </div>

              <div className="flex-1 overflow-y-auto space-y-2 pr-1 scrollbar-thin">
                {inMemoryLogs.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs font-mono text-slate-400">
                    Waiting for traffic stream...
                  </div>
                ) : (
                  inMemoryLogs.map((txn, idx) => (
                    <div
                      key={txn.reference || idx}
                      className={`border px-3 py-2 rounded-lg flex items-center justify-between transition-colors font-mono text-xs ${
                        txn.status === 'ERROR'
                          ? 'border-amber-100 bg-amber-50/20 text-amber-800'
                          : txn.decision === 'REJECT'
                          ? 'border-rose-100 bg-rose-50/20 text-rose-800'
                          : 'border-slate-100 bg-slate-50/40 text-slate-700'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center space-x-1.5">
                          <span className="font-semibold">{txn.reference}</span>
                          <span className={`text-[9px] px-1 py-0.2 rounded font-bold uppercase ${
                            txn.decision === 'REJECT'
                              ? 'bg-rose-100 text-rose-800'
                              : txn.decision === 'REVIEW'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}>
                            {txn.type}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500">
                          Amount: <span className="font-semibold text-slate-700">${txn.amount.toLocaleString()}</span>
                        </p>
                      </div>

                      <div className="text-right space-y-0.5 text-[10px]">
                        <span className={`font-bold block ${
                          txn.decision === 'REJECT' ? 'text-rose-600' :
                          txn.status === 'ERROR' ? 'text-amber-700' : 'text-slate-500'
                        }`}>
                          {txn.status === 'ERROR' ? 'FAILED' : txn.decision} ({txn.latencyMs}ms)
                        </span>
                        {txn.errorType && (
                          <span className="text-[9px] text-amber-600 block leading-tight font-medium">
                            {txn.errorType}
                          </span>
                        )}
                        <span className="text-[9px] text-slate-400 block">
                          {new Date(txn.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Stream 2: Blocked Fraud Alerts */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4 flex flex-col h-[400px]">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 flex-shrink-0">
                <div className="flex items-center space-x-2">
                  <ShieldAlert className="w-4 h-4 text-rose-600" />
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider font-mono">
                    Blocked Fraud Alerts (REJECT Decisions)
                  </h3>
                </div>
                <span className="text-[9px] font-bold text-rose-600 font-mono bg-rose-50 px-2 py-0.5 rounded border border-rose-100 uppercase">
                  DB COMMITS
                </span>
              </div>

              <div className="flex-1 overflow-y-auto space-y-2 pr-1 scrollbar-thin">
                {blockedLogs.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs font-mono text-slate-400">
                    No fraud alerts triggered yet.
                  </div>
                ) : (
                  blockedLogs.map((txn, idx) => (
                    <div
                      key={txn.reference || idx}
                      className="border border-rose-100 bg-rose-50/20 px-3 py-2.5 rounded-lg flex items-center justify-between transition-colors font-mono text-xs text-rose-900"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center space-x-1.5">
                          <span className="font-bold text-rose-700">{txn.reference}</span>
                          <span className="bg-rose-100 text-rose-800 text-[9px] font-bold px-1.5 py-0.5 rounded">
                            {txn.type}
                          </span>
                        </div>
                        <p className="text-[10px] text-rose-600">
                          Amount: <span className="font-bold text-rose-800">${txn.amount.toLocaleString()}</span> • 
                          Prob: <span className="font-bold text-rose-800">{(txn.fraudProbability * 100).toFixed(1)}%</span>
                        </p>
                      </div>

                      <div className="text-right space-y-1 text-[10px]">
                        <span className="font-bold text-rose-600 block">BLOCKED</span>
                        <span className="text-[9px] text-slate-400">
                          {new Date(txn.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

          </div>

        </div>

      </div>

    </div>
  );
};

export default StressTest;
