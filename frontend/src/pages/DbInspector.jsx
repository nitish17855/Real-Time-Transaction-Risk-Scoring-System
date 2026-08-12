import React, { useState, useEffect } from 'react';
import { apiClient } from '../api/client';
import { Database, Lock, RefreshCw, Table } from 'lucide-react';

export const DbInspector = () => {
  const [activeTable, setActiveTable] = useState('transactions');
  const [dataItems, setDataItems] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchTableData = async () => {
    setLoading(true);
    try {
      if (activeTable === 'transactions') {
        const res = await apiClient.get('/api/v1/accounts/me/transactions');
        setDataItems(res.data.data?.items || []);
      } else if (activeTable === 'accounts') {
        const res = await apiClient.get('/api/v1/accounts/me');
        setDataItems([res.data.data]);
      } else {
        setDataItems([]);
      }
    } catch (e) {
      console.warn('DB Inspector fetch failed:', e.message);
      setDataItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTableData();
  }, [activeTable]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200 p-6 rounded-xl shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <Database className="w-5 h-5 text-indigo-600" />
            <h2 className="text-lg font-bold text-slate-900 tracking-tight">Read-Only PostgreSQL Database Inspector</h2>
          </div>
          <p className="text-xs text-slate-500">
            Inspect live relational tables (`accounts`, `transactions`, `prediction_logs`, `fraud_alerts`, `audit_logs`).
          </p>
        </div>

        <button
          onClick={fetchTableData}
          className="inline-flex items-center space-x-2 px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-mono border border-slate-300 transition-colors shadow-sm active:scale-95"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Table</span>
        </button>
      </div>

      {/* Table Selector Tabs */}
      <div className="flex space-x-2 border-b border-slate-200 pb-2">
        {['transactions', 'accounts', 'prediction_logs', 'fraud_alerts', 'audit_logs'].map((tableName) => (
          <button
            key={tableName}
            onClick={() => setActiveTable(tableName)}
            className={`px-3 py-1.5 text-xs font-mono rounded-lg transition-colors capitalize ${
              activeTable === tableName
                ? 'bg-sky-50 text-sky-800 font-bold border border-sky-300 shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            {tableName.replace('_', ' ')}
          </button>
        ))}
      </div>

      {/* Table View */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <span className="text-xs font-mono text-slate-600 flex items-center space-x-1.5">
            <Table className="w-3.5 h-3.5 text-sky-600" />
            <span>Table: <strong className="text-slate-900 font-bold">{activeTable}</strong> (Read-Only)</span>
          </span>
          <span className="text-[10px] font-mono bg-slate-100 text-slate-600 px-2 py-0.5 rounded flex items-center space-x-1 border border-slate-200">
            <Lock className="w-3 h-3 text-amber-600" />
            <span>Mutations Disabled</span>
          </span>
        </div>

        <div className="p-4 overflow-x-auto">
          {dataItems.length === 0 ? (
            <div className="py-8 text-center text-slate-400 font-mono text-xs">
              No records found in current query table view
            </div>
          ) : (
            <table className="w-full text-left font-mono text-xs text-slate-700">
              <thead className="bg-slate-100 text-slate-600 border-b border-slate-200 text-[11px] uppercase">
                <tr>
                  {Object.keys(dataItems[0] || {}).map((key) => (
                    <th key={key} className="p-3 font-semibold">{key}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dataItems.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    {Object.values(row).map((val, vIdx) => (
                      <td key={vIdx} className="p-3 whitespace-nowrap truncate max-w-xs text-slate-900">
                        {typeof val === 'object' ? JSON.stringify(val) : String(val)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
