import React from 'react';
import { BookOpen, ShieldCheck, Cpu } from 'lucide-react';

export const DocsPage = () => {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="bg-white border border-slate-200 p-6 rounded-xl space-y-2 shadow-sm">
        <div className="flex items-center space-x-2">
          <BookOpen className="w-5 h-5 text-sky-600" />
          <h2 className="text-lg font-bold text-slate-900 tracking-tight">Embedded Backend Documentation & API Reference</h2>
        </div>
        <p className="text-xs text-slate-500">
          Complete engineering specifications, PaySim feature formulas, and API contracts.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* ML Feature Engineering Specs */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-sm">
          <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
            <Cpu className="w-4 h-4 text-purple-600" />
            <h3 className="text-sm font-semibold text-slate-900">PaySim Feature Engineering Pipeline</h3>
          </div>

          <div className="space-y-3 text-xs text-slate-700 font-mono">
            <p className="text-slate-500">Features constructed by backend FeatureEngine.js:</p>
            <ul className="list-disc list-inside space-y-1.5 text-slate-700 bg-slate-50 p-4 rounded-lg border border-slate-200">
              <li><strong className="text-sky-700 font-semibold">amount</strong>: Raw transaction numerical value</li>
              <li><strong className="text-sky-700 font-semibold">oldbalanceOrg</strong>: Sender balance prior to transaction</li>
              <li><strong className="text-sky-700 font-semibold">newbalanceOrig</strong>: Sender balance after transaction</li>
              <li><strong className="text-sky-700 font-semibold">oldbalanceDest</strong>: Receiver balance prior to transaction</li>
              <li><strong className="text-sky-700 font-semibold">newbalanceDest</strong>: Receiver balance after transaction</li>
              <li><strong className="text-emerald-700 font-semibold">sender_balance_change</strong>: oldbalanceOrg - newbalanceOrig</li>
              <li><strong className="text-emerald-700 font-semibold">receiver_balance_change</strong>: newbalanceDest - oldbalanceDest</li>
              <li><strong className="text-indigo-700 font-semibold">type_* (One-Hot Encoded)</strong>: CASH_OUT, DEBIT, PAYMENT, TRANSFER (CASH_IN baseline)</li>
            </ul>
          </div>
        </div>

        {/* Risk Thresholds & Decision Engine */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-sm">
          <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <h3 className="text-sm font-semibold text-slate-900">Risk Decision Engine Rules</h3>
          </div>

          <div className="space-y-3 text-xs text-slate-700 font-mono">
            <p className="text-slate-500">Rules evaluated from threshold.json:</p>
            <div className="space-y-2.5">
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg">
                <p className="font-bold text-emerald-800">APPROVE (Probability &lt; 0.30)</p>
                <p className="text-[11px] text-slate-600">Proceeds automatically with transaction balance mutations. Returns HTTP 200 OK.</p>
              </div>
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                <p className="font-bold text-amber-800">REVIEW (0.30 &lt;= Probability &lt; 0.70)</p>
                <p className="text-[11px] text-slate-600">Proceeds transaction, flags manualReview: true, creates HIGH FraudAlert. Returns HTTP 202 Accepted.</p>
              </div>
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg">
                <p className="font-bold text-rose-800">REJECT (Probability &gt;= 0.70)</p>
                <p className="text-[11px] text-slate-600">Blocks transaction (FAILED_FRAUD), rolls back balance mutations, creates CRITICAL FraudAlert. Returns HTTP 422.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
