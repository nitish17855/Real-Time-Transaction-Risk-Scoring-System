import React, { useState } from 'react';
import { Copy, Check, Code } from 'lucide-react';

export const CodeBlock = ({ data, title, language = 'json', requestId }) => {
  const [copied, setCopied] = useState(false);

  const formattedContent = typeof data === 'string' 
    ? data 
    : JSON.stringify(data, null, 2);

  const handleCopy = () => {
    navigator.clipboard.writeText(formattedContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-slate-900 border border-slate-700/60 rounded-xl overflow-hidden font-mono text-xs shadow-md">
      <div className="flex items-center justify-between px-3.5 py-2.5 bg-slate-950 border-b border-slate-800">
        <div className="flex items-center space-x-2">
          <Code className="w-3.5 h-3.5 text-sky-400" />
          <span className="font-medium text-slate-200">{title || 'Payload / Response'}</span>
          {requestId && (
            <span className="text-[10px] bg-slate-800 text-sky-300 px-2 py-0.5 rounded font-mono border border-slate-700">
              {requestId}
            </span>
          )}
        </div>
        <button
          onClick={handleCopy}
          className="flex items-center space-x-1 text-slate-400 hover:text-slate-200 transition-colors px-2 py-1 rounded bg-slate-800/80 hover:bg-slate-800 border border-slate-700"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-emerald-400" />
              <span className="text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>

      <div className="p-4 overflow-x-auto max-h-96 text-slate-200 leading-relaxed font-mono bg-slate-900/90">
        <pre>{formattedContent}</pre>
      </div>
    </div>
  );
};
