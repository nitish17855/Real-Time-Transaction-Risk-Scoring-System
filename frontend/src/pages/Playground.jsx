import React, { useState } from 'react';
import { apiClient } from '../api/client';
import { CodeBlock } from '../components/CodeBlock';
import {
  Terminal,
  Send,
  Code,
  Check,
  Copy,
  Clock,
} from 'lucide-react';

export const Playground = () => {
  const [selectedEndpointIndex, setSelectedEndpointIndex] = useState(0);
  const [requestBodyText, setRequestBodyText] = useState('');
  const [snippetTab, setSnippetTab] = useState('curl');
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState(null);
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  const endpoints = [
    {
      category: 'System Probes',
      method: 'GET',
      path: '/health',
      title: 'Health Check Probe',
      desc: 'Returns system operational status, database connection state, and ML process health.',
      defaultBody: null,
    },
    {
      category: 'System Probes',
      method: 'GET',
      path: '/ready',
      title: 'Readiness Probe',
      desc: 'Probes PostgreSQL DB ping, Python ML daemon, and model metadata alignment.',
      defaultBody: null,
    },
    {
      category: 'Authentication',
      method: 'POST',
      path: '/api/v1/auth/register',
      title: 'Register User',
      desc: 'Creates a new user account, hashes password, and returns a JWT access token.',
      defaultBody: JSON.stringify({
        fullName: 'Jane Doe',
        email: `jane_${Math.floor(Math.random() * 10000)}@example.com`,
        password: 'SecurePassword123!'
      }, null, 2),
    },
    {
      category: 'Authentication',
      method: 'POST',
      path: '/api/v1/auth/login',
      title: 'User Login',
      desc: 'Authenticates credentials and returns a JWT access token.',
      defaultBody: JSON.stringify({
        email: 'jane.doe@example.com',
        password: 'SecurePassword123!'
      }, null, 2),
    },
    {
      category: 'Account Management',
      method: 'GET',
      path: '/api/v1/accounts/me',
      title: 'Account Summary',
      desc: 'Retrieves authenticated user bank account summary and current balance.',
      defaultBody: null,
    },
    {
      category: 'Account Management',
      method: 'GET',
      path: '/api/v1/accounts/me/balance',
      title: 'Get Account Balance',
      desc: 'Retrieves current available balance.',
      defaultBody: null,
    },
    {
      category: 'Account Management',
      method: 'GET',
      path: '/api/v1/accounts/me/transactions',
      title: 'Transaction Ledger History',
      desc: 'Paginated, filtered, and sorted transaction history.',
      defaultBody: null,
    },
    {
      category: 'Banking Operations',
      method: 'POST',
      path: '/api/v1/transactions/transfer',
      title: 'Execute Transfer',
      desc: 'Account-to-account funds transfer passing through Python ML risk engine.',
      defaultBody: JSON.stringify({
        receiverAccountNumber: '1098765432',
        amount: 250.00
      }, null, 2),
    },
    {
      category: 'Banking Operations',
      method: 'POST',
      path: '/api/v1/transactions/payment',
      title: 'Execute Payment',
      desc: 'Merchant purchase deduction with real-time risk assessment.',
      defaultBody: JSON.stringify({
        merchantId: 'MERCHANT_AMAZON_01',
        amount: 89.99
      }, null, 2),
    },
    {
      category: 'Banking Operations',
      method: 'POST',
      path: '/api/v1/transactions/cash-in',
      title: 'Deposit Cash-In',
      desc: 'Deposits cash funds into user account.',
      defaultBody: JSON.stringify({
        amount: 500.00
      }, null, 2),
    },
    {
      category: 'Account Management',
      method: 'PATCH',
      path: '/api/v1/accounts/me/freeze',
      title: 'Freeze Account',
      desc: 'Suspends user bank account (status = SUSPENDED).',
      defaultBody: null,
    },
    {
      category: 'Account Management',
      method: 'PATCH',
      path: '/api/v1/accounts/me/unfreeze',
      title: 'Unfreeze Account',
      desc: 'Restores account back to ACTIVE status.',
      defaultBody: null,
    },
  ];

  const currentEp = endpoints[selectedEndpointIndex];

  const handleSelectEndpoint = (index) => {
    setSelectedEndpointIndex(index);
    setRequestBodyText(endpoints[index].defaultBody || '');
    setResponse(null);
  };

  const handleSendRequest = async () => {
    setLoading(true);
    setResponse(null);

    const startTime = Date.now();

    try {
      let bodyData = null;
      if (currentEp.method !== 'GET' && requestBodyText) {
        bodyData = JSON.parse(requestBodyText);
      }

      let res;
      if (currentEp.method === 'GET') {
        res = await apiClient.get(currentEp.path);
      } else if (currentEp.method === 'POST') {
        res = await apiClient.post(currentEp.path, bodyData);
      } else if (currentEp.method === 'PATCH') {
        res = await apiClient.patch(currentEp.path, bodyData);
      }

      const latencyMs = Date.now() - startTime;

      setResponse({
        status: res.status,
        latencyMs,
        requestId: res.headers['x-request-id'] || 'req_' + Math.random().toString(36).substr(2, 6),
        headers: res.headers,
        data: res.data,
      });
    } catch (err) {
      const latencyMs = Date.now() - startTime;
      const resErr = err.response;

      setResponse({
        status: resErr?.status || 500,
        latencyMs,
        requestId: resErr?.headers?.['x-request-id'] || 'req_err',
        headers: resErr?.headers || {},
        data: resErr?.data || { success: false, error: { message: err.message } },
        isError: true,
      });
    } finally {
      setLoading(false);
    }
  };

  const getCurlSnippet = () => {
    let curl = `curl -X ${currentEp.method} "http://localhost:5000${currentEp.path}" \\\n  -H "Content-Type: application/json"`;
    const token = localStorage.getItem('token');
    if (token) {
      curl += ` \\\n  -H "Authorization: Bearer ${token}"`;
    }
    if (requestBodyText && currentEp.method !== 'GET') {
      curl += ` \\\n  -d '${requestBodyText.replace(/\n/g, '')}'`;
    }
    return curl;
  };

  const getFetchSnippet = () => {
    let code = `fetch('http://localhost:5000${currentEp.path}', {\n  method: '${currentEp.method}',\n  headers: {\n    'Content-Type': 'application/json',\n    'Authorization': 'Bearer ${localStorage.getItem('token') || 'YOUR_JWT_TOKEN'}'\n  }`;
    if (requestBodyText && currentEp.method !== 'GET') {
      code += `,\n  body: JSON.stringify(${requestBodyText.replace(/\n/g, '')})`;
    }
    code += `\n})\n.then(res => res.json())\n.then(data => console.log(data));`;
    return code;
  };

  const getAxiosSnippet = () => {
    let code = `import axios from 'axios';\n\nconst response = await axios({\n  method: '${currentEp.method.toLowerCase()}',\n  url: 'http://localhost:5000${currentEp.path}',\n  headers: {\n    'Authorization': 'Bearer ${localStorage.getItem('token') || 'YOUR_JWT_TOKEN'}'\n  }`;
    if (requestBodyText && currentEp.method !== 'GET') {
      code += `,\n  data: ${requestBodyText.replace(/\n/g, '')}`;
    }
    code += `\n});\nconsole.log(response.data);`;
    return code;
  };

  const activeSnippet =
    snippetTab === 'curl'
      ? getCurlSnippet()
      : snippetTab === 'fetch'
      ? getFetchSnippet()
      : getAxiosSnippet();

  const handleCopySnippet = () => {
    navigator.clipboard.writeText(activeSnippet);
    setCopiedSnippet(true);
    setTimeout(() => setCopiedSnippet(false), 2000);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200 p-6 rounded-xl shadow-sm">
        <div>
          <h2 className="text-lg font-bold text-slate-900 tracking-tight flex items-center space-x-2">
            <Terminal className="w-5 h-5 text-emerald-600" />
            <span>Interactive Backend API Playground</span>
          </h2>
          <p className="text-xs text-slate-500">
            Inspect headers, payloads, latency, status codes, and code generators for all backend APIs.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Endpoint Selector */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-4 space-y-3 h-fit shadow-sm">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider px-2">Backend Endpoints</h3>
          <div className="space-y-1">
            {endpoints.map((ep, idx) => {
              const isSelected = selectedEndpointIndex === idx;
              return (
                <button
                  key={idx}
                  onClick={() => handleSelectEndpoint(idx)}
                  className={`w-full text-left px-3 py-2.5 rounded-lg text-xs transition-all flex items-center justify-between ${
                    isSelected
                      ? 'bg-sky-50 border border-sky-300 text-sky-900 font-semibold shadow-sm'
                      : 'hover:bg-slate-50 text-slate-600'
                  }`}
                >
                  <div className="flex items-center space-x-2 truncate">
                    <span
                      className={`font-mono text-[10px] px-1.5 py-0.5 rounded uppercase font-bold ${
                        ep.method === 'GET'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : ep.method === 'POST'
                          ? 'bg-sky-50 text-sky-700 border border-sky-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}
                    >
                      {ep.method}
                    </span>
                    <span className="truncate text-slate-800">{ep.title}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Column: Request & Response Inspector */}
        <div className="lg:col-span-8 space-y-6">
          {/* Active Endpoint Info & Form */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-mono">{currentEp.category}</span>
                <h3 className="text-base font-bold text-slate-900">{currentEp.title}</h3>
                <p className="text-xs text-slate-500">{currentEp.desc}</p>
              </div>

              <button
                onClick={handleSendRequest}
                disabled={loading}
                className="inline-flex items-center space-x-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs shadow-sm transition-all active:scale-95 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{loading ? 'Sending...' : 'Send Request'}</span>
              </button>
            </div>

            <div className="flex items-center space-x-2 bg-slate-50 px-3 py-2 rounded-lg border border-slate-200 font-mono text-xs text-slate-800">
              <span className="font-bold text-sky-600">{currentEp.method}</span>
              <span className="text-slate-900">{currentEp.path}</span>
            </div>

            {/* Request Body Editor */}
            {currentEp.method !== 'GET' && (
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-700">Request Body (JSON)</label>
                <textarea
                  value={requestBodyText}
                  onChange={(e) => setRequestBodyText(e.target.value)}
                  rows={5}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg p-3 text-xs font-mono text-slate-900 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 shadow-inner"
                />
              </div>
            )}
          </div>

          {/* Response Inspector */}
          {response && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center space-x-3">
                  <span
                    className={`px-2.5 py-1 rounded text-xs font-mono font-bold ${
                      response.status < 300
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-rose-50 text-rose-700 border border-rose-200'
                    }`}
                  >
                    HTTP {response.status}
                  </span>
                  <span className="text-xs text-slate-500 font-mono flex items-center space-x-1">
                    <Clock className="w-3.5 h-3.5 text-sky-600" />
                    <span>{response.latencyMs} ms</span>
                  </span>
                </div>

                <span className="text-xs text-slate-500 font-mono">
                  {response.requestId}
                </span>
              </div>

              <CodeBlock title="Response Body" data={response.data} requestId={response.requestId} />
            </div>
          )}

          {/* Code Generators (cURL, Fetch, Axios) */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2">
                <Code className="w-4 h-4 text-purple-600" />
                <h3 className="text-sm font-semibold text-slate-900">Code Generator Snippets</h3>
              </div>

              <div className="flex space-x-1 bg-slate-100 p-1 rounded-lg border border-slate-200">
                {['curl', 'fetch', 'axios'].map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setSnippetTab(tab)}
                    className={`px-2.5 py-1 text-[11px] font-mono rounded uppercase transition-colors ${
                      snippetTab === tab
                        ? 'bg-white text-sky-700 font-bold shadow-sm'
                        : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative bg-slate-900 p-4 rounded-xl border border-slate-700 font-mono text-xs text-slate-200 leading-relaxed overflow-x-auto shadow-sm">
              <button
                onClick={handleCopySnippet}
                className="absolute top-3 right-3 text-slate-400 hover:text-slate-200 transition-colors p-1.5 bg-slate-800 rounded border border-slate-700"
              >
                {copiedSnippet ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
              <pre>{activeSnippet}</pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
