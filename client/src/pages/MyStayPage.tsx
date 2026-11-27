import React, { useCallback, useEffect, useState } from 'react';
import { KeyRound, ShieldCheck, FileDown, LogOut, CheckCircle2, AlertCircle } from 'lucide-react';
import { apiClient } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';
import { useRealtimeDomainEvents } from '../lib/socket';
import { StudentRecord } from '../types';
import { formatPaise, getTodayIST } from '../utils/plates';
import { PwaStatusBanners } from '../components/pwa/PwaStatusBanners';

export const MyStayPage: React.FC = () => {
  const { isAdmin, memberId: authMemberId } = useAuth();
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [selectedMemberId, setSelectedMemberId] = useState<string>(authMemberId || '');
  const [overview, setOverview] = useState<any>(null);
  const [preferredLeaveDate, setPreferredLeaveDate] = useState(getTodayIST());
  const [reason, setReason] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  useEffect(() => {
    if (authMemberId) {
      setSelectedMemberId(authMemberId);
      return;
    }
    if (isAdmin) {
      void apiClient
        .get<{ success: boolean; data: StudentRecord[] }>('/students')
        .then((res) => {
          if (res.success && res.data?.length) {
            setStudents(res.data);
            setSelectedMemberId((prev) => prev || res.data[0].studentId);
          }
        })
        .catch(() => undefined);
    }
  }, [authMemberId, isAdmin]);

  const loadStay = useCallback(async () => {
    if (!selectedMemberId) return;
    try {
      const qs = isAdmin ? `?memberId=${selectedMemberId}` : '';
      const res = await apiClient.get<{ success: boolean; data: any }>(`/stays/me${qs}`);
      if (res.success) setOverview(res.data);
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Unable to load stay profile.' });
    }
  }, [selectedMemberId, isAdmin]);

  useEffect(() => {
    void loadStay();
  }, [loadStay]);

  useRealtimeDomainEvents(['stay:updated', 'deposit:updated'], () => {
    void loadStay();
  });

  const handleCheckoutRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiClient.post('/stays/me/checkout-request', {
        memberId: selectedMemberId,
        preferredLeaveDate,
        reason: reason.trim(),
      });
      setReason('');
      setFeedback({ type: 'success', message: 'Checkout request submitted for hostel review.' });
      await loadStay();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Checkout request failed.' });
    }
  };

  const stay = overview?.stay;
  const deposit = overview?.deposit;
  const clearances = overview?.clearances || [];

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      <PwaStatusBanners />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-medium tracking-tight text-neutral-900">
            My hostel stay & deposit
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            Room stay status, security deposit ledger, checkout requests, and clearance certificates.
          </p>
        </div>
        {isAdmin && students.length > 0 && (
          <select
            value={selectedMemberId}
            onChange={(e) => setSelectedMemberId(e.target.value)}
            className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-sm text-neutral-900"
          >
            {students.map((s) => (
              <option key={s.studentId} value={s.studentId}>
                {s.displayName}
              </option>
            ))}
          </select>
        )}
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

      {!stay ? (
        <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-600">
          No active hostel stay found for the selected student profile.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-neutral-200 bg-white p-5">
              <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
                <span>Stay lifecycle</span>
                <KeyRound className="w-4 h-4 text-neutral-600" strokeWidth={1.5} />
              </div>
              <div className="mt-2 text-lg font-medium text-neutral-900">{stay.status}</div>
              <div className="mt-1 text-xs text-neutral-500 tabular-nums">
                Joined {stay.joinedOn}
                {stay.actualLeftOn ? ` · Left ${stay.actualLeftOn}` : ''}
              </div>
            </div>

            <div className="rounded-xl border border-neutral-200 bg-white p-5">
              <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
                <span>Security deposit held</span>
                <ShieldCheck className="w-4 h-4 text-neutral-600" strokeWidth={1.5} />
              </div>
              <div className="mt-2 text-lg font-medium text-neutral-900 tabular-nums">
                {deposit ? formatPaise(deposit.heldBalancePaise) : '₹0'}
              </div>
              <div className="mt-1 text-xs text-neutral-500 tabular-nums">
                {deposit?.account?.expectedDepositPaise
                  ? `Expected ${formatPaise(deposit.account.expectedDepositPaise)}`
                  : 'No deposit required'}
              </div>
            </div>

            <div className="rounded-xl border border-neutral-200 bg-white p-5">
              <div className="text-xs font-medium text-neutral-500">Clearance certificates</div>
              <div className="mt-2 space-y-1.5">
                {clearances.map((c: any) => (
                  <button
                    key={c.clearanceId}
                    type="button"
                    onClick={() =>
                      apiClient.download(
                        `/stays/${stay.stayId}/clearances/${c.clearanceId}.pdf`,
                        `Clearance-${c.sequence}.pdf`
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-md border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-xs font-medium text-neutral-800 hover:bg-neutral-100"
                  >
                    <FileDown className="w-3.5 h-3.5" strokeWidth={1.5} />
                    Download clearance #{c.sequence}
                  </button>
                ))}
                {clearances.length === 0 && (
                  <div className="text-xs text-neutral-500">Issued upon checkout completion.</div>
                )}
              </div>
            </div>
          </div>

          {stay.status === 'ACTIVE' && (
            <form
              onSubmit={handleCheckoutRequest}
              className="rounded-xl border border-neutral-200 bg-white p-5 space-y-3"
            >
              <div className="flex items-center gap-2">
                <LogOut className="w-4 h-4 text-neutral-700" strokeWidth={1.5} />
                <h2 className="text-base font-medium text-neutral-900">Request room checkout</h2>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  type="date"
                  required
                  value={preferredLeaveDate}
                  onChange={(e) => setPreferredLeaveDate(e.target.value)}
                  className="rounded-lg border border-neutral-200 px-3 py-2 text-sm tabular-nums"
                />
                <input
                  type="text"
                  placeholder="Reason / forwarding note"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="rounded-lg border border-neutral-200 px-3 py-2 text-sm sm:col-span-2"
                />
              </div>
              <button
                type="submit"
                className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
              >
                Submit checkout request
              </button>
            </form>
          )}

          <div className="rounded-xl border border-neutral-200 bg-white overflow-hidden">
            <div className="border-b border-neutral-200 px-5 py-3.5">
              <h2 className="text-sm font-medium text-neutral-900">Deposit transaction ledger</h2>
            </div>
            <div className="divide-y divide-neutral-100">
              {(deposit?.transactions || []).map((tx: any) => (
                <div
                  key={tx.txId}
                  className="flex items-center justify-between px-5 py-3 text-sm"
                >
                  <div>
                    <div className="font-medium text-neutral-900">{tx.txType}</div>
                    <div className="text-xs text-neutral-500">
                      {tx.txDate} · {tx.method} {tx.note ? `· ${tx.note}` : ''}
                    </div>
                  </div>
                  <div className="font-medium text-neutral-900 tabular-nums">
                    {formatPaise(tx.amountPaise)}
                  </div>
                </div>
              ))}
              {(!deposit?.transactions || deposit.transactions.length === 0) && (
                <div className="px-5 py-6 text-center text-sm text-neutral-500">
                  No deposit transactions recorded.
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default MyStayPage;
