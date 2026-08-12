import React, { useState } from 'react';
import { useApp } from '../contexts/AppContext';
import { apiClient } from '../api/client';
import {
  UserPlus,
  DollarSign,
  Lock,
  Unlock,
  CreditCard,
  PlusCircle,
  CheckCircle2,
} from 'lucide-react';

export const AccountManager = () => {
  const { accountSummary, fetchAccountSummary, loginUser } = useApp();

  const [depositAmount, setDepositAmount] = useState('500.00');
  const [depositLoading, setDepositLoading] = useState(false);
  const [depositMessage, setDepositMessage] = useState(null);

  // New Account Creation State
  const [showCreateAccount, setShowCreateAccount] = useState(false);
  const [newFullName, setNewFullName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('SecurePass123!');
  const [createLoading, setCreateLoading] = useState(false);
  const [createMessage, setCreateMessage] = useState(null);

  // Freeze/Unfreeze Loading
  const [statusLoading, setStatusLoading] = useState(false);

  // Handle Cash-In Deposit (Adds Balance to Account)
  const handleAddBalance = async (e) => {
    e.preventDefault();
    setDepositLoading(true);
    setDepositMessage(null);

    try {
      await apiClient.post('/api/v1/transactions/cash-in', {
        amount: Number(depositAmount),
      });

      setDepositMessage({
        type: 'success',
        text: `Successfully added $${depositAmount} to account balance!`,
      });

      await fetchAccountSummary();
    } catch (err) {
      setDepositMessage({
        type: 'error',
        text: err.response?.data?.error?.detail || err.message || 'Deposit failed',
      });
    } finally {
      setDepositLoading(false);
    }
  };

  // Handle Account Freeze / Unfreeze Toggle
  const handleToggleFreeze = async () => {
    setStatusLoading(true);
    try {
      const isFrozen = accountSummary?.status === 'SUSPENDED';
      const endpoint = isFrozen ? '/api/v1/accounts/me/unfreeze' : '/api/v1/accounts/me/freeze';
      
      await apiClient.patch(endpoint);
      await fetchAccountSummary();
    } catch (err) {
      console.error('Failed to update account freeze status:', err);
    } finally {
      setStatusLoading(false);
    }
  };

  // Handle Registering a New Account
  const handleCreateNewAccount = async (e) => {
    e.preventDefault();
    setCreateLoading(true);
    setCreateMessage(null);

    try {
      const res = await apiClient.post('/api/v1/auth/register', {
        fullName: newFullName,
        email: newEmail,
        password: newPassword,
      });

      const { user, token } = res.data.data;
      loginUser(user, token);

      setCreateMessage({
        type: 'success',
        text: `Account created successfully for ${user.fullName}!`,
      });

      setShowCreateAccount(false);
      setNewFullName('');
      setNewEmail('');
    } catch (err) {
      setCreateMessage({
        type: 'error',
        text: err.response?.data?.error?.detail || err.message || 'Account creation failed',
      });
    } finally {
      setCreateLoading(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 shadow-inner">
            <CreditCard className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">Account Management & Balance Provisioning</h3>
            <p className="text-xs text-slate-500">Utilizes AccountController, AccountRepository & Cash-In Transactions</p>
          </div>
        </div>

        <button
          onClick={() => setShowCreateAccount(!showCreateAccount)}
          className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium text-xs transition-all shadow-sm active:scale-95"
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>{showCreateAccount ? 'Cancel' : 'Create New Account'}</span>
        </button>
      </div>

      {/* Active Account Details Card */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 space-y-1">
          <span className="text-[11px] text-slate-500 font-mono">Account Number</span>
          <p className="text-lg font-bold font-mono text-sky-600">
            {accountSummary?.accountNumber || 'Loading...'}
          </p>
          <span className="text-[10px] text-slate-400 font-mono">Managed by AccountRepository</span>
        </div>

        <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 space-y-1">
          <span className="text-[11px] text-slate-500 font-mono">Available Balance</span>
          <p className="text-lg font-bold font-mono text-emerald-600">
            ${accountSummary?.availableBalance || '0.00'}
          </p>
          <span className="text-[10px] text-slate-400 font-mono">PostgreSQL Decimal Precision</span>
        </div>

        <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[11px] text-slate-500 font-mono">Account Status</span>
            <div>
              <span
                className={`px-2.5 py-0.5 rounded text-xs font-mono font-bold uppercase ${
                  accountSummary?.status === 'ACTIVE'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                }`}
              >
                {accountSummary?.status || 'ACTIVE'}
              </span>
            </div>
          </div>

          <button
            onClick={handleToggleFreeze}
            disabled={statusLoading}
            className={`px-3 py-1.5 rounded text-xs font-mono font-medium transition-all flex items-center space-x-1 ${
              accountSummary?.status === 'SUSPENDED'
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                : 'bg-rose-600 hover:bg-rose-500 text-white'
            }`}
          >
            {accountSummary?.status === 'SUSPENDED' ? (
              <>
                <Unlock className="w-3.5 h-3.5" />
                <span>Unfreeze</span>
              </>
            ) : (
              <>
                <Lock className="w-3.5 h-3.5" />
                <span>Freeze</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Add Balance (Deposit) Form */}
      <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 space-y-4">
        <h4 className="text-xs font-semibold text-slate-800 uppercase tracking-wider flex items-center space-x-2">
          <PlusCircle className="w-4 h-4 text-emerald-600" />
          <span>Add Balance to Account (Cash-In Deposit)</span>
        </h4>

        <form onSubmit={handleAddBalance} className="flex flex-col sm:flex-row items-center gap-3">
          <div className="w-full sm:w-64">
            <input
              type="number"
              step="0.01"
              min="1.00"
              value={depositAmount}
              onChange={(e) => setDepositAmount(e.target.value)}
              placeholder="Amount ($)"
              className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 font-mono shadow-sm"
              required
            />
          </div>

          <button
            type="submit"
            disabled={depositLoading}
            className="w-full sm:w-auto inline-flex items-center justify-center space-x-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs transition-all shadow-sm active:scale-95 disabled:opacity-50"
          >
            <DollarSign className="w-3.5 h-3.5" />
            <span>{depositLoading ? 'Adding Funds...' : 'Add Balance'}</span>
          </button>
        </form>

        {depositMessage && (
          <p
            className={`text-xs font-mono ${
              depositMessage.type === 'success' ? 'text-emerald-600' : 'text-rose-600'
            }`}
          >
            {depositMessage.text}
          </p>
        )}
      </div>

      {/* Create New Account Form Modal/Panel */}
      {showCreateAccount && (
        <div className="bg-slate-50 p-5 rounded-lg border border-sky-200 space-y-4">
          <h4 className="text-xs font-semibold text-slate-800 uppercase tracking-wider flex items-center space-x-2">
            <UserPlus className="w-4 h-4 text-sky-600" />
            <span>Create New Bank Customer & Account</span>
          </h4>

          <form onSubmit={handleCreateNewAccount} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-[11px] text-slate-600 mb-1">Full Name</label>
              <input
                type="text"
                value={newFullName}
                onChange={(e) => setNewFullName(e.target.value)}
                placeholder="e.g. Alex Morgan"
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 shadow-sm"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-600 mb-1">Email Address</label>
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="alex.morgan@example.com"
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 shadow-sm"
                required
              />
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                disabled={createLoading}
                className="w-full inline-flex items-center justify-center space-x-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium text-xs transition-all shadow-sm active:scale-95 disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{createLoading ? 'Creating...' : 'Provision Account'}</span>
              </button>
            </div>
          </form>

          {createMessage && (
            <p
              className={`text-xs font-mono ${
                createMessage.type === 'success' ? 'text-emerald-600' : 'text-rose-600'
              }`}
            >
              {createMessage.text}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
