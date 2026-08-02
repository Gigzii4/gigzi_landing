import { useState, useEffect, useCallback } from 'react';
import { useAuthStore } from '../../store/authStore';
import { getMethod, postMethod, putMethod } from '../../utils/apiService';
import {
  IndianRupee,
  TrendingUp,
  TrendingDown,
  Calendar,
  Download,
  ArrowDownToLine,
  ShieldCheck,
  Pencil,
} from 'lucide-react';

function isValidUpiId(value) {
  return /^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(String(value || '').trim());
}

function normalizeMobile(value) {
  let digits = String(value || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  return digits;
}

function isDebitTxn(transaction) {
  const type = String(transaction?.type || '').toLowerCase();
  return type === 'debit' || type === 'withdrawal' || type === 'payout';
}

export default function ArtistWallet() {
  const { token } = useAuthStore();
  const [wallet, setWallet] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawing, setWithdrawing] = useState(false);
  const [message, setMessage] = useState('');
  const [upiId, setUpiId] = useState('');
  const [upiMobile, setUpiMobile] = useState('');
  const [draftId, setDraftId] = useState('');
  const [draftMobile, setDraftMobile] = useState('');
  const [editingUpi, setEditingUpi] = useState(false);
  const [savingUpi, setSavingUpi] = useState(false);
  const [upiMessage, setUpiMessage] = useState('');

  const fetchWallet = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const [walletRes, transactionsRes] = await Promise.all([
        getMethod('/artist/wallet/balance', token),
        getMethod('/artist/wallet/transactions', token),
      ]);

      if (walletRes?.success || walletRes?.data) {
        const data = walletRes.data || walletRes;
        setWallet(data);
        const nextId = data.upiId || '';
        const nextMobile = data.upiMobile || '';
        setUpiId(nextId);
        setUpiMobile(nextMobile);
        setDraftId(nextId);
        setDraftMobile(nextMobile);
        if (!nextId && !nextMobile) setEditingUpi(true);
      }

      if (transactionsRes?.success && transactionsRes?.data) {
        setTransactions(Array.isArray(transactionsRes.data) ? transactionsRes.data : []);
      } else if (Array.isArray(transactionsRes?.data)) {
        setTransactions(transactionsRes.data);
      }
    } catch (error) {
      console.error('Error fetching wallet:', error);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchWallet();
  }, [fetchWallet]);

  const balance = Number(wallet?.balance ?? wallet?.availableBalance ?? 0);
  const hasUpi = !!(upiId || upiMobile);

  const handleSaveUpi = async () => {
    const id = draftId.trim().toLowerCase();
    const mobile = normalizeMobile(draftMobile);
    setUpiMessage('');

    if (!id && !mobile) {
      setUpiMessage('Add your UPI ID or UPI mobile number');
      return;
    }
    if (id && !isValidUpiId(id)) {
      setUpiMessage('Enter a valid UPI ID (e.g. name@oksbi)');
      return;
    }
    if (mobile && !/^[6-9]\d{9}$/.test(mobile)) {
      setUpiMessage('Enter a valid 10-digit UPI mobile number');
      return;
    }

    setSavingUpi(true);
    try {
      const res = await putMethod(
        '/artist/profile',
        { upiId: id || null, upiMobile: mobile || null },
        token
      );
      if (res?.error || res?.success === false) {
        setUpiMessage(res?.error || res?.message || 'Failed to save UPI');
        return;
      }
      setUpiId(id);
      setUpiMobile(mobile);
      setEditingUpi(false);
      setUpiMessage('Saved — you are ready to get paid on Gigzi.');
    } catch (err) {
      setUpiMessage(err?.message || 'Failed to save UPI');
    } finally {
      setSavingUpi(false);
    }
  };

  const handleWithdraw = async () => {
    if (!hasUpi) {
      setMessage('Add your UPI details above before withdrawing');
      setEditingUpi(true);
      return;
    }
    const amount = Number(withdrawAmount);
    if (!amount || amount <= 0) {
      setMessage('Enter a valid withdrawal amount');
      return;
    }
    if (amount > balance) {
      setMessage('Amount exceeds available balance');
      return;
    }
    setWithdrawing(true);
    setMessage('');
    try {
      const res = await postMethod('/artist/wallet/withdraw', { amount }, token);
      if (res?.error || res?.success === false) {
        setMessage(res?.error?.message || res?.message || 'Withdrawal failed');
      } else {
        setMessage(res?.message || 'Withdrawal request submitted');
        setWithdrawAmount('');
        await fetchWallet();
      }
    } catch (err) {
      setMessage(err?.message || 'Withdrawal failed');
    } finally {
      setWithdrawing(false);
    }
  };

  const exportCsv = () => {
    if (!transactions.length) {
      setMessage('No transactions to export');
      return;
    }
    const header = 'Date,Description,Amount,Status\n';
    const rows = transactions
      .map((t) => {
        const date = new Date(t.createdAt || t.date).toLocaleDateString('en-IN');
        const desc = String(t.description || t.type || 'Payment').replace(/,/g, ' ');
        const amount = t.amount ?? 0;
        const status = t.status || 'Completed';
        return `${date},${desc},${amount},${status}`;
      })
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gigzi-wallet-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F5F6FA]">
      <header className="bg-gradient-to-r from-[#021d5c] to-[#0f766e] text-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-8 pb-12">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Wallet</h1>
          <p className="text-white/75 text-sm mt-1">
            Earnings, UPI payouts, and withdrawals
          </p>
          <div className="mt-6 rounded-2xl bg-white/10 border border-white/15 p-5">
            <p className="text-white/70 text-sm mb-1">Available balance</p>
            <p className="text-4xl font-bold tabular-nums">
              ₹{Number(balance).toLocaleString('en-IN')}
            </p>
          </div>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 -mt-4 pb-12 relative z-10 space-y-4">
        {loading ? (
          <div className="bg-white rounded-2xl h-40 animate-pulse border border-[#EEF0F6]" />
        ) : (
          <>
            {/* Get paid / UPI */}
            <section className="bg-white rounded-2xl border border-[#EEF0F6] shadow-sm p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <IndianRupee className="w-5 h-5 text-emerald-600" />
                    <h2 className="text-lg font-bold text-slate-900">Get paid</h2>
                  </div>
                  <p className="text-sm text-slate-500">
                    Add your UPI so Gigzi can send earnings to you.
                  </p>
                </div>
                {!editingUpi && (
                  <button
                    type="button"
                    onClick={() => {
                      setDraftId(upiId);
                      setDraftMobile(upiMobile);
                      setEditingUpi(true);
                      setUpiMessage('');
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#021d5c] bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-full"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit
                  </button>
                )}
              </div>

              <div className="flex items-start gap-2 rounded-xl bg-emerald-50 border border-emerald-100 px-3 py-2.5 mb-4">
                <ShieldCheck className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
                <p className="text-sm text-emerald-900">
                  Clients never see your UPI. It’s only for Gigzi payouts.
                </p>
              </div>

              {editingUpi ? (
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-500 mb-1.5 block">
                      UPI ID
                    </label>
                    <input
                      value={draftId}
                      onChange={(e) => setDraftId(e.target.value)}
                      placeholder="name@oksbi / number@ybl"
                      className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm"
                    />
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-px bg-slate-200" />
                    <span className="text-[11px] font-semibold text-slate-400">OR</span>
                    <div className="flex-1 h-px bg-slate-200" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-500 mb-1.5 block">
                      UPI mobile number
                    </label>
                    <div className="flex items-center border border-slate-200 rounded-xl px-4 py-2.5">
                      <span className="text-slate-500 font-semibold text-sm mr-2">+91</span>
                      <input
                        value={draftMobile}
                        onChange={(e) =>
                          setDraftMobile(e.target.value.replace(/\D/g, '').slice(0, 10))
                        }
                        placeholder="10-digit number"
                        className="flex-1 outline-none text-sm"
                        inputMode="numeric"
                        maxLength={10}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveUpi}
                    disabled={savingUpi}
                    className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#021d5c] text-white font-semibold disabled:opacity-50"
                  >
                    {savingUpi ? 'Saving…' : 'Save UPI'}
                  </button>
                </div>
              ) : (
                <div className="rounded-xl bg-slate-50 border border-slate-100 px-4 py-3">
                  {upiId ? (
                    <p className="text-sm font-semibold text-slate-900">UPI ID · {upiId}</p>
                  ) : null}
                  {upiMobile ? (
                    <p className="text-sm font-semibold text-slate-900 mt-0.5">
                      Mobile · +91 {upiMobile}
                    </p>
                  ) : null}
                  {!hasUpi ? (
                    <p className="text-sm font-medium text-amber-700">No UPI saved yet</p>
                  ) : null}
                </div>
              )}
              {upiMessage ? (
                <p className="text-sm text-slate-600 mt-3">{upiMessage}</p>
              ) : null}
            </section>

            {/* Withdraw */}
            <section className="bg-white rounded-2xl border border-[#EEF0F6] shadow-sm p-5 sm:p-6">
              <h2 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
                <ArrowDownToLine className="w-5 h-5 text-[#4D55CC]" />
                Request withdrawal
              </h2>
              {!hasUpi ? (
                <p className="text-sm text-amber-700 mb-3">
                  Save your UPI above first — then you can withdraw.
                </p>
              ) : null}
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  placeholder="Amount (₹)"
                  className="flex-1 border border-slate-200 rounded-xl px-4 py-3"
                />
                <button
                  type="button"
                  onClick={handleWithdraw}
                  disabled={withdrawing}
                  className="px-6 py-3 rounded-xl bg-[#4D55CC] text-white font-semibold disabled:opacity-50"
                >
                  {withdrawing ? 'Submitting…' : 'Withdraw'}
                </button>
              </div>
              {message ? <p className="text-sm text-slate-600 mt-3">{message}</p> : null}
            </section>

            {/* Transactions */}
            <section className="bg-white rounded-2xl border border-[#EEF0F6] shadow-sm p-5 sm:p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-bold text-slate-900">Transactions</h2>
                <button
                  type="button"
                  onClick={exportCsv}
                  className="flex items-center text-[#4D55CC] font-semibold hover:opacity-80 text-sm"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Export CSV
                </button>
              </div>

              {transactions.length === 0 ? (
                <div className="text-center py-12">
                  <TrendingUp className="w-14 h-14 text-slate-300 mx-auto mb-3" />
                  <p className="text-slate-500">No transactions yet</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {transactions.map((transaction) => {
                    const debit = isDebitTxn(transaction);
                    const amount = Number(transaction.amount ?? 0);
                    return (
                      <div
                        key={transaction._id || `${transaction.createdAt}-${transaction.amount}`}
                        className="flex items-center justify-between p-4 border border-slate-100 rounded-xl"
                      >
                        <div className="flex items-center">
                          <div
                            className={`w-11 h-11 rounded-full flex items-center justify-center mr-3 ${
                              debit ? 'bg-rose-50' : 'bg-emerald-50'
                            }`}
                          >
                            {debit ? (
                              <TrendingDown className="w-5 h-5 text-rose-600" />
                            ) : (
                              <TrendingUp className="w-5 h-5 text-emerald-600" />
                            )}
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900">
                              {transaction.description ||
                                transaction.note ||
                                transaction.type ||
                                'Payment'}
                            </p>
                            <div className="flex items-center text-slate-500 text-sm mt-0.5">
                              <Calendar className="w-3.5 h-3.5 mr-1" />
                              {new Date(
                                transaction.createdAt || transaction.date
                              ).toLocaleDateString()}
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <p
                            className={`font-bold text-lg tabular-nums ${
                              debit ? 'text-rose-600' : 'text-emerald-600'
                            }`}
                          >
                            {debit ? '-' : '+'}₹{Math.abs(amount).toLocaleString('en-IN')}
                          </p>
                          <p className="text-xs text-slate-500 capitalize">
                            {transaction.status || (debit ? 'Debit' : 'Credit')}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
