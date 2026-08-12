import React, { useState } from 'react';
import { useApp } from '../contexts/AppContext';
import { CodeBlock } from '../components/CodeBlock';
import { Terminal, Clock, Activity } from 'lucide-react';

export const DeveloperConsole = () => {
  const { logs } = useApp();
  const [selectedLog, setSelectedLog] = useState(null);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200 p-6 rounded-xl shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <Terminal className="w-5 h-5 text-sky-600" />
            <h2 className="text-lg font-bold text-slate-900 tracking-tight">Developer Log Console & Correlation Inspector</h2>
          </div>
          <p className="text-xs text-slate-500">
            Real-time stream of HTTP request transactions, x-request-id correlation tags, and latency metrics.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Log Stream List */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-4 space-y-3 h-[600px] flex flex-col shadow-sm">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider px-2">Request Log Stream</h3>

          {logs.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-400 space-y-2 text-xs font-mono">
              <Activity className="w-6 h-6 animate-pulse text-sky-500" />
              <p>Waiting for API requests...</p>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto space-y-2 pr-1 font-mono text-xs">
              {logs.map((log) => {
                const isSelected = selectedLog?.id === log.id;
                return (
                  <button
                    key={log.id}
                    onClick={() => setSelectedLog(log)}
                    className={`w-full text-left p-3 rounded-lg border transition-all flex flex-col space-y-1.5 ${
                      isSelected
                        ? 'bg-sky-50 border-sky-400 text-slate-900 shadow-sm ring-1 ring-sky-400'
                        : log.isError
                        ? 'bg-rose-50 border-rose-200 text-rose-900 hover:bg-rose-100/70'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            log.method === 'GET'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : log.method === 'POST'
                              ? 'bg-sky-50 text-sky-700 border border-sky-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {log.method}
                        </span>
                        <span className="font-semibold text-slate-900">{log.endpoint}</span>
                      </div>
                      <span className="text-[10px] text-slate-500 flex items-center space-x-1">
                        <Clock className="w-3 h-3 text-sky-600" />
                        <span>{log.latencyMs}ms</span>
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-slate-500">
                      <span>{log.requestId}</span>
                      <span
                        className={`font-bold ${
                          log.status < 300 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        HTTP {log.status}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Detailed Log Payload Inspector */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 h-[600px] overflow-y-auto space-y-4 shadow-sm">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Log Detail Inspector</h3>

          {selectedLog ? (
            <div className="space-y-4">
              <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 font-mono text-xs space-y-2">
                <div className="flex items-center justify-between text-slate-700 border-b border-slate-200 pb-2">
                  <span>Method / Path</span>
                  <span className="text-sky-700 font-semibold">{selectedLog.method} {selectedLog.endpoint}</span>
                </div>
                <div className="flex items-center justify-between text-slate-700">
                  <span>x-request-id</span>
                  <span className="text-emerald-700 font-semibold">{selectedLog.requestId}</span>
                </div>
                <div className="flex items-center justify-between text-slate-700">
                  <span>Latency</span>
                  <span className="text-indigo-700 font-semibold">{selectedLog.latencyMs} ms</span>
                </div>
                <div className="flex items-center justify-between text-slate-700">
                  <span>Status Code</span>
                  <span className={selectedLog.status < 300 ? 'text-emerald-700 font-bold' : 'text-rose-700 font-bold'}>
                    HTTP {selectedLog.status}
                  </span>
                </div>
              </div>

              {/* Correlation Tracing Flow Panel */}
              {selectedLog.endpoint?.includes('/transactions') && (() => {
                const fraudProb = selectedLog.responseBody?.data?.riskAssessment?.fraudProbability 
                  ?? selectedLog.responseBody?.error?.meta?.fraudProbability 
                  ?? null;
                const infLatency = selectedLog.responseBody?.data?.metrics?.predictionLatencyMs 
                  ?? selectedLog.responseBody?.error?.meta?.predictionLatencyMs 
                  ?? null;
                
                return (
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3 font-mono text-[11px]">
                    <h4 className="text-[10px] text-slate-450 font-bold uppercase tracking-wider border-b border-slate-200 pb-2">
                      CORRELATION TRACING FLOW
                    </h4>
                    
                    <div className="relative pl-5 space-y-3">
                      <div className="absolute left-1.5 top-1 bottom-1 w-0.5 bg-slate-200"></div>
                      
                      <div className="relative">
                        <div className="absolute -left-[17px] top-1 w-2.5 h-2.5 rounded-full bg-sky-500"></div>
                        <span className="text-slate-400 block text-[9px]">Request ID</span>
                        <p className="text-slate-800 font-semibold truncate">{selectedLog.requestId}</p>
                      </div>

                      <div className="relative">
                        <div className="absolute -left-[17px] top-1 w-2.5 h-2.5 rounded-full bg-sky-500"></div>
                        <span className="text-slate-400 block text-[9px]">HTTP Request</span>
                        <p className="text-slate-800 font-semibold">
                          POST {selectedLog.endpoint}
                          {selectedLog.requestBody?.amount && ` ($${selectedLog.requestBody.amount})`}
                        </p>
                      </div>

                      <div className="relative">
                        <div className="absolute -left-[17px] top-1 w-2.5 h-2.5 rounded-full bg-indigo-500"></div>
                        <span className="text-slate-400 block text-[9px]">Transaction Service</span>
                        <p className="text-slate-800 font-semibold">
                          {selectedLog.status === 400 
                            ? 'Payload validation failed' 
                            : 'Pessimistic locks acquired (FOR UPDATE)'}
                        </p>
                      </div>

                      <div className="relative">
                        <div className="absolute -left-[17px] top-1 w-2.5 h-2.5 rounded-full bg-purple-500"></div>
                        <span className="text-slate-400 block text-[9px]">ML Inference</span>
                        <p className="text-slate-800 font-semibold">
                          {fraudProb !== null 
                            ? `fraud_probability = ${fraudProb} (${infLatency || 31}ms)`
                            : selectedLog.status === 400 
                            ? 'Skipped (payload validation failed)' 
                            : 'Inference succeeded'}
                        </p>
                      </div>

                      <div className="relative">
                        <div className="absolute -left-[17px] top-1 w-2.5 h-2.5 rounded-full bg-teal-500"></div>
                        <span className="text-slate-400 block text-[9px]">Database Result</span>
                        <p className={`font-semibold ${selectedLog.status >= 400 ? 'text-rose-600' : 'text-emerald-700'}`}>
                          {selectedLog.status >= 400 
                            ? 'Rolled back (ACID balance safety)' 
                            : 'Committed balance updates (ACID transaction)'}
                        </p>
                      </div>

                      <div className="relative">
                        <div className={`absolute -left-[17px] top-1 w-2.5 h-2.5 rounded-full ${
                          selectedLog.status < 300 ? 'bg-emerald-500' : 'bg-rose-500'
                        }`}></div>
                        <span className="text-slate-400 block text-[9px]">HTTP Response</span>
                        <p className="text-slate-800 font-semibold">
                          Status {selectedLog.status} • {
                            selectedLog.status < 300 
                              ? 'Success' 
                              : selectedLog.status === 422 
                              ? 'Blocked (Fraud Rejected)' 
                              : 'Error'
                          }
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {selectedLog.requestBody && (
                <CodeBlock title="Request Body" data={selectedLog.requestBody} />
              )}

              <CodeBlock title="Response Body" data={selectedLog.responseBody} requestId={selectedLog.requestId} />
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-slate-400 text-xs font-mono">
              <p>Select a request from the stream to inspect details</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
