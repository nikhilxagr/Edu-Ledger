import React, { useCallback, useEffect, useState } from 'react';
import {
  CreditCard,
  UtensilsCrossed,
  BedDouble,
  Receipt,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiClient } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';
import { useRealtimeDomainEvents } from '../lib/socket';
import { createIdempotencyKey, formatPaise, getCurrentMonthIST, rupeeInputToPaise } from '../utils/plates';
import { PwaStatusBanners } from '../components/pwa/PwaStatusBanners';

export const PaymentsPage: React.FC = () => {
  const { isAuthenticated, isAdmin, isSuperAdmin, memberId: authMemberId } = useAuth();
  const [activeTab, setActiveTab] = useState<'mess' | 'room' | 'expenses'>('mess');
  const [month, setMonth] = useState(getCurrentMonthIST());
  const [messSummary, setMessSummary] = useState<any>(null);
  const [roomOverview, setRoomOverview] = useState<any>(null);
  const [expenseSummary, setExpenseSummary] = useState<any>(null);
  const [upiIntent, setUpiIntent] = useState<{ memberId: string; upiUri: string; amountPaise: number } | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Payment record state
  const [payMemberId, setPayMemberId] = useState(authMemberId || '');
  const [payRupees, setPayRupees] = useState('');
  const [payMethod, setPayMethod] = useState<'upi' | 'cash' | 'bank_transfer' | 'other'>('upi');
  const [payRef, setPayRef] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const mRes = await apiClient.get<{ success: boolean; data: any }>(`/payments/summary/${month}`);
      if (mRes.success && mRes.data) setMessSummary(mRes.data);

      if (isAuthenticated) {
        if (authMemberId || isAdmin) {
          if (isAdmin) {
            const [rSum, eSum] = await Promise.all([
              apiClient.get<{ success: boolean; data: any }>(`/room-fees/summary/${month}`).catch(() => null),
              apiClient.get<{ success: boolean; data: any }>(`/expenses/summary/${month}`).catch(() => null),
            ]);
            if (rSum?.success) setRoomOverview(rSum.data);
            if (eSum?.success) setExpenseSummary(eSum.data);
          } else {
            const [rMe, eSum] = await Promise.all([
              apiClient.get<{ success: boolean; data: any }>(`/room-fees/me?month=${month}`).catch(() => null),
              apiClient.get<{ success: boolean; data: any }>(`/expenses/summary/${month}`).catch(() => null),
            ]);
            if (rMe?.success) setRoomOverview(rMe.data);
            if (eSum?.success) setExpenseSummary(eSum.data);
          }
        }
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Unable to load payment summary.' });
    }
  }, [month, isAuthenticated, isAdmin, authMemberId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useRealtimeDomainEvents(['payment:updated', 'meal:updated', 'room-fees:updated', 'expenses:updated', 'settlement:updated'], () => {
    void loadAll();
  });

  const handlePrepareUpi = async (memberId: string) => {
    setFeedback(null);
    try {
      const res = await apiClient.post<{ success: boolean; data: { upiUri: string; remainingAmountPaise: number } }>(
        '/payments/prepare',
        { month, memberId }
      );
      if (res.success && res.data) {
        setUpiIntent({
          memberId,
          upiUri: res.data.upiUri,
          amountPaise: res.data.remainingAmountPaise,
        });
        setPayMemberId(memberId);
        setPayRupees(String(Math.max(1, Math.round(res.data.remainingAmountPaise / 100))));
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Unable to prepare UPI intent.' });
    }
  };

  const handleRecordMessPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiClient.post('/payments', {
        month,
        memberId: payMemberId,
        amountPaise: rupeeInputToPaise(payRupees),
        method: payMethod,
        reference: payRef.trim() || undefined,
        idempotencyKey: createIdempotencyKey('messpay'),
      });
      setPayRupees('');
      setPayRef('');
      setUpiIntent(null);
      setFeedback({ type: 'success', message: 'Mess payment recorded on ledger.' });
      await loadAll();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Payment recording failed.' });
    }
  };

  const handleVoidMessPayment = async (paymentId: string) => {
    try {
      await apiClient.post(`/payments/${paymentId}/void`, { reason: 'Admin void' });
      setFeedback({ type: 'success', message: 'Payment voided.' });
      await loadAll();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Void failed.' });
    }
  };

  const memberEntries = Object.entries<any>(messSummary?.members || {});

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      <PwaStatusBanners />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-medium tracking-tight text-neutral-900">
            Payments & triple-ledger dues
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            Track mess bills, room accommodation rent, and shared expense reimbursements independently.
          </p>
        </div>
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-sm text-neutral-900 tabular-nums"
        />
      </div>

      <div className="inline-flex rounded-lg border border-neutral-200 bg-neutral-50 p-1">
        <button
          type="button"
          onClick={() => setActiveTab('mess')}
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
            activeTab === 'mess' ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:text-neutral-900'
          }`}
        >
          <UtensilsCrossed className="w-3.5 h-3.5" strokeWidth={1.5} />
          Mess ledger
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('room')}
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
            activeTab === 'room' ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:text-neutral-900'
          }`}
        >
          <BedDouble className="w-3.5 h-3.5" strokeWidth={1.5} />
          Room fees
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('expenses')}
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
            activeTab === 'expenses' ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:text-neutral-900'
          }`}
        >
          <Receipt className="w-3.5 h-3.5" strokeWidth={1.5} />
          Shared expenses
        </button>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-lg border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-700" strokeWidth={1.5} />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-700" strokeWidth={1.5} />
            )}
            <span>{feedback.message}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)} className="text-xs font-medium">
            Dismiss
          </button>
        </div>
      )}

      {activeTab === 'mess' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-neutral-200 bg-white p-4">
              <div className="text-xs text-neutral-500">Total mess billed</div>
              <div className="mt-1 text-xl font-medium text-neutral-900 tabular-nums">
                {formatPaise(messSummary?.totalBillPaise ?? 0)}
              </div>
            </div>
            <div className="rounded-xl border border-neutral-200 bg-white p-4">
              <div className="text-xs text-neutral-500">Collected payments</div>
              <div className="mt-1 text-xl font-medium text-emerald-700 tabular-nums">
                {formatPaise(messSummary?.totalPaidPaise ?? 0)}
              </div>
            </div>
            <div className="rounded-xl border border-neutral-200 bg-white p-4">
              <div className="text-xs text-neutral-500">Remaining due</div>
              <div className="mt-1 text-xl font-medium text-neutral-900 tabular-nums">
                {formatPaise(messSummary?.totalRemainingPaise ?? 0)}
              </div>
            </div>
          </div>

          {upiIntent && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-neutral-50 px-5 py-4">
              <div>
                <div className="text-sm font-medium text-neutral-900">
                  UPI payment ready for {messSummary?.members?.[upiIntent.memberId]?.displayName || upiIntent.memberId}
                </div>
                <div className="text-xs text-neutral-600 tabular-nums">
                  Amount: {formatPaise(upiIntent.amountPaise)}
                </div>
              </div>
              <a
                href={upiIntent.upiUri}
                className="inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
              >
                <CreditCard className="w-4 h-4" strokeWidth={1.5} />
                Open UPI app
                <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
              </a>
            </div>
          )}

          {isAuthenticated && (
            <form
              onSubmit={handleRecordMessPayment}
              className="rounded-xl border border-neutral-200 bg-white p-5 space-y-3"
            >
              <h2 className="text-base font-medium text-neutral-900">Record mess payment</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <select
                  required
                  value={payMemberId}
                  onChange={(e) => setPayMemberId(e.target.value)}
                  className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="">-- Select student --</option>
                  {memberEntries
                    .filter(([id]) => isAdmin || id === authMemberId)
                    .map(([id, m]) => (
                      <option key={id} value={id}>
                        {m.displayName} (Due {formatPaise(m.remainingAmountPaise)})
                      </option>
                    ))}
                </select>
                <input
                  type="number"
                  required
                  min="1"
                  placeholder="Amount INR"
                  value={payRupees}
                  onChange={(e) => setPayRupees(e.target.value)}
                  className="rounded-lg border border-neutral-200 px-3 py-2 text-sm tabular-nums"
                />
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as any)}
                  className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="upi">UPI</option>
                  <option value="cash">Cash</option>
                  <option value="bank_transfer">Bank transfer</option>
                  <option value="other">Other</option>
                </select>
                <input
                  type="text"
                  placeholder="UTR / reference"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  className="rounded-lg border border-neutral-200 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
              >
                Save mess payment
              </button>
            </form>
          )}

          <div className="rounded-xl border border-neutral-200 bg-white overflow-x-auto">
            <table className="min-w-full divide-y divide-neutral-200 text-sm">
              <thead className="bg-neutral-50 text-left text-xs font-medium text-neutral-600">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Mess bill</th>
                  <th className="px-4 py-3">Paid</th>
                  <th className="px-4 py-3">Remaining</th>
                  <th className="px-4 py-3">Status</th>
                  {isAuthenticated && <th className="px-4 py-3 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {memberEntries.map(([id, m]) => (
                  <tr key={id}>
                    <td className="px-4 py-3 font-medium text-neutral-900">{m.displayName}</td>
                    <td className="px-4 py-3 text-neutral-900 tabular-nums">{formatPaise(m.billAmountPaise)}</td>
                    <td className="px-4 py-3 text-emerald-700 tabular-nums">{formatPaise(m.paidAmountPaise)}</td>
                    <td className="px-4 py-3 text-neutral-900 tabular-nums">{formatPaise(m.remainingAmountPaise)}</td>
                    <td className="px-4 py-3 capitalize text-xs font-medium text-neutral-700">{m.status.replace('_', ' ')}</td>
                    {isAuthenticated && (
                      <td className="px-4 py-3 text-right">
                        {m.remainingAmountPaise > 0 && (isAdmin || id === authMemberId) && (
                          <button
                            type="button"
                            onClick={() => handlePrepareUpi(id)}
                            className="rounded border border-neutral-200 px-2.5 py-1 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
                          >
                            Prepare UPI
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {messSummary?.payments?.length > 0 && (
            <div className="rounded-xl border border-neutral-200 bg-white overflow-hidden">
              <div className="border-b border-neutral-200 px-5 py-3.5">
                <h3 className="text-sm font-medium text-neutral-900">Recorded mess receipts</h3>
              </div>
              <div className="divide-y divide-neutral-100">
                {messSummary.payments.map((p: any) => (
                  <div key={p.paymentId} className="flex items-center justify-between px-5 py-3 text-sm">
                    <div>
                      <div className="font-medium text-neutral-900">
                        {messSummary.members?.[p.memberId]?.displayName || p.memberId}{' '}
                        {p.status === 'voided' && (
                          <span className="ml-1 text-xs text-neutral-500">(Voided)</span>
                        )}
                      </div>
                      <div className="text-xs text-neutral-500">
                        {p.method} {p.reference ? `· ${p.reference}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-medium tabular-nums">{formatPaise(p.amountPaise)}</span>
                      {isSuperAdmin && p.status === 'recorded' && (
                        <button
                          type="button"
                          onClick={() => handleVoidMessPayment(p.paymentId)}
                          className="rounded border border-neutral-200 px-2 py-0.5 text-xs text-neutral-600 hover:bg-neutral-50"
                        >
                          Void
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'room' && (
        <div className="rounded-xl border border-neutral-200 bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-medium text-neutral-900">Room accommodation fees ({month})</h2>
              <p className="text-xs text-neutral-500">
                Room rent uses an independent charge & payment ledger separate from mess billing.
              </p>
            </div>
            <Link
              to="/room-fees"
              className="rounded-lg bg-neutral-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-neutral-800"
            >
              Open room fee portal
            </Link>
          </div>
          {roomOverview?.totals ? (
            <div className="grid grid-cols-3 gap-4 pt-2">
              <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
                <div className="text-xs text-neutral-500">Issued net</div>
                <div className="text-lg font-medium tabular-nums">{formatPaise(roomOverview.totals.netPaise)}</div>
              </div>
              <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
                <div className="text-xs text-neutral-500">Collected</div>
                <div className="text-lg font-medium text-emerald-700 tabular-nums">{formatPaise(roomOverview.totals.paidPaise)}</div>
              </div>
              <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
                <div className="text-xs text-neutral-500">Remaining</div>
                <div className="text-lg font-medium tabular-nums">{formatPaise(roomOverview.totals.remainingPaise)}</div>
              </div>
            </div>
          ) : roomOverview?.currentCharge ? (
            <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-4 text-sm">
              Current balance due: <strong>{formatPaise(roomOverview.currentCharge.remainingAmountPaise)}</strong>
            </div>
          ) : (
            <p className="text-sm text-neutral-500">Sign in to inspect room fee details.</p>
          )}
        </div>
      )}

      {activeTab === 'expenses' && (
        <div className="rounded-xl border border-neutral-200 bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-medium text-neutral-900">Shared household expenses ({month})</h2>
              <p className="text-xs text-neutral-500">
                Equal, personal, and custom outside expenses and member-to-member reimbursements.
              </p>
            </div>
            <Link
              to="/expenses"
              className="rounded-lg bg-neutral-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-neutral-800"
            >
              Open shared expenses
            </Link>
          </div>
          {expenseSummary ? (
            <div className="text-sm text-neutral-700">
              {expenseSummary.members
                ? `${Object.keys(expenseSummary.members).length} members tracked in household split ledger.`
                : `You owe ${formatPaise(expenseSummary.owedToOthersPaise || 0)} · Owed to you ${formatPaise(expenseSummary.owedToMePaise || 0)}.`}
            </div>
          ) : (
            <p className="text-sm text-neutral-500">Sign in as a member or admin to view split balances.</p>
          )}
        </div>
      )}
    </div>
  );
};

export default PaymentsPage;
