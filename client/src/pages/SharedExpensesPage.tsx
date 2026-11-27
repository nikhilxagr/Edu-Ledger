import React, { useCallback, useEffect, useState } from 'react';
import { Receipt, ArrowRightLeft, PlusCircle, CheckCircle2, AlertCircle } from 'lucide-react';
import { apiClient } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';
import { useRealtimeDomainEvents } from '../lib/socket';
import { SharedExpenseView, StudentRecord } from '../types';
import {
  createIdempotencyKey,
  formatPaise,
  getCurrentMonthIST,
  getTodayIST,
  rupeeInputToPaise,
} from '../utils/plates';
import { PwaStatusBanners } from '../components/pwa/PwaStatusBanners';

export const SharedExpensesPage: React.FC = () => {
  const { isAdmin, isSuperAdmin } = useAuth();
  const [month, setMonth] = useState(getCurrentMonthIST());
  const [expenses, setExpenses] = useState<SharedExpenseView[]>([]);
  const [reimbursements, setReimbursements] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  // Add Expense form (Admin+)
  const [date, setDate] = useState(getTodayIST());
  const [category, setCategory] = useState('groceries');
  const [description, setDescription] = useState('');
  const [amountRupees, setAmountRupees] = useState('');
  const [paidByMemberId, setPaidByMemberId] = useState('');
  const [splitType, setSplitType] = useState<'equal' | 'personal' | 'custom'>('equal');
  const [participantIds, setParticipantIds] = useState<string[]>([]);

  // Record reimbursement form
  const [reimbExpenseId, setReimbExpenseId] = useState('');
  const [reimbFromId, setReimbFromId] = useState('');
  const [reimbRupees, setReimbRupees] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [expRes, sumRes, reimbRes] = await Promise.all([
        apiClient.get<{ success: boolean; data: SharedExpenseView[] }>(`/expenses?month=${month}`),
        apiClient.get<{ success: boolean; data: any }>(`/expenses/summary/${month}`),
        apiClient.get<{ success: boolean; data: any[] }>(`/expenses/reimbursements?month=${month}`),
      ]);
      if (expRes.success) setExpenses(expRes.data || []);
      if (sumRes.success) setSummary(sumRes.data);
      if (reimbRes.success) setReimbursements(reimbRes.data || []);

      if (isAdmin) {
        const stRes = await apiClient.get<{ success: boolean; data: StudentRecord[] }>('/students');
        if (stRes.success && stRes.data) {
          setStudents(stRes.data);
          setPaidByMemberId((p) => p || stRes.data[0]?.studentId || '');
          setParticipantIds((p) => (p.length ? p : stRes.data.map((s) => s.studentId)));
        }
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Unable to load shared expenses.' });
    }
  }, [month, isAdmin]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useRealtimeDomainEvents(['expenses:updated', 'payment:updated', 'settlement:updated'], () => {
    void loadAll();
  });

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiClient.post('/expenses', {
        date,
        category,
        description: description.trim(),
        totalAmountPaise: rupeeInputToPaise(amountRupees),
        paidByMemberId,
        splitType,
        participantIds: splitType === 'personal' ? [paidByMemberId] : participantIds,
        idempotencyKey: createIdempotencyKey('exp'),
      });
      setDescription('');
      setAmountRupees('');
      setFeedback({ type: 'success', message: 'Shared expense recorded cleanly.' });
      await loadAll();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Failed to record shared expense.' });
    }
  };

  const handleRecordReimbursement = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiClient.post(`/expenses/${reimbExpenseId}/reimbursements`, {
        fromMemberId: reimbFromId,
        amountPaise: rupeeInputToPaise(reimbRupees),
        method: 'upi',
        idempotencyKey: createIdempotencyKey('reimb'),
      });
      setReimbRupees('');
      setFeedback({ type: 'success', message: 'Reimbursement settled on expense ledger.' });
      await loadAll();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Reimbursement failed.' });
    }
  };

  const handleVoidExpense = async (expenseId: string) => {
    try {
      await apiClient.post(`/expenses/${expenseId}/void`, { reason: 'Admin correction' });
      setFeedback({ type: 'success', message: 'Expense voided cleanly.' });
      await loadAll();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Unable to void expense.' });
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      <PwaStatusBanners />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-medium tracking-tight text-neutral-900">
            Shared & outside expenses
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            Equal, personal, and custom splits with deterministic paise allocation and reimbursement tracking.
          </p>
        </div>
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-sm text-neutral-900 tabular-nums"
        />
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

      {summary && 'members' in summary ? (
        <div className="rounded-xl border border-neutral-200 bg-white p-5">
          <h2 className="text-sm font-medium text-neutral-900 mb-3">
            Household reimbursement balances ({month})
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {Object.entries<any>(summary.members).map(([id, m]) => (
              <div key={id} className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
                <div className="text-sm font-medium text-neutral-900">{m.displayName || id}</div>
                <div className="mt-1 text-xs text-neutral-600 tabular-nums">
                  Paid: {formatPaise(m.paidPaise)} · Share: {formatPaise(m.spendingSharePaise)}
                </div>
                <div className="mt-1 flex items-center justify-between text-xs tabular-nums">
                  <span className="text-rose-700">Owes: {formatPaise(m.owedToOthersPaise)}</span>
                  <span className="text-emerald-700">Owed: {formatPaise(m.owedToMePaise)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : summary ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div className="rounded-xl border border-neutral-200 bg-white p-4">
            <div className="text-xs text-neutral-500">You paid</div>
            <div className="mt-1 text-xl font-medium text-neutral-900 tabular-nums">
              {formatPaise(summary.paidPaise || 0)}
            </div>
          </div>
          <div className="rounded-xl border border-neutral-200 bg-white p-4">
            <div className="text-xs text-neutral-500">Your expense share</div>
            <div className="mt-1 text-xl font-medium text-neutral-900 tabular-nums">
              {formatPaise(summary.spendingSharePaise || 0)}
            </div>
          </div>
          <div className="rounded-xl border border-neutral-200 bg-white p-4">
            <div className="text-xs text-neutral-500">You owe others</div>
            <div className="mt-1 text-xl font-medium text-rose-700 tabular-nums">
              {formatPaise(summary.owedToOthersPaise || 0)}
            </div>
          </div>
          <div className="rounded-xl border border-neutral-200 bg-white p-4">
            <div className="text-xs text-neutral-500">Owed to you</div>
            <div className="mt-1 text-xl font-medium text-emerald-700 tabular-nums">
              {formatPaise(summary.owedToMePaise || 0)}
            </div>
          </div>
        </div>
      ) : null}

      {isAdmin && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleCreateExpense}
            className="rounded-xl border border-neutral-200 bg-white p-5 space-y-3"
          >
            <h3 className="text-base font-medium text-neutral-900 flex items-center gap-2">
              <PlusCircle className="w-4 h-4 text-neutral-700" strokeWidth={1.5} />
              Log shared or outside expense
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="rounded-lg border border-neutral-200 px-3 py-2 text-sm tabular-nums"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm"
              >
                <option value="groceries">Groceries & Supplies</option>
                <option value="street_food">Outside Food & Dining</option>
                <option value="utilities">Utilities & Wi-Fi</option>
                <option value="maintenance">Maintenance</option>
                <option value="other">Other</option>
              </select>
              <input
                type="text"
                required
                placeholder="Description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="rounded-lg border border-neutral-200 px-3 py-2 text-sm col-span-2"
              />
              <input
                type="number"
                required
                min="1"
                placeholder="Total amount INR"
                value={amountRupees}
                onChange={(e) => setAmountRupees(e.target.value)}
                className="rounded-lg border border-neutral-200 px-3 py-2 text-sm tabular-nums"
              />
              <select
                value={splitType}
                onChange={(e) => setSplitType(e.target.value as any)}
                className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm"
              >
                <option value="equal">Equal split</option>
                <option value="personal">Personal only</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">Paid by</label>
              <select
                required
                value={paidByMemberId}
                onChange={(e) => setPaidByMemberId(e.target.value)}
                className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm"
              >
                {students.map((s) => (
                  <option key={s.studentId} value={s.studentId}>
                    {s.displayName}
                  </option>
                ))}
              </select>
            </div>
            {splitType === 'equal' && students.length > 0 && (
              <div>
                <div className="text-xs font-medium text-neutral-700 mb-1">Split between</div>
                <div className="flex flex-wrap gap-2">
                  {students.map((s) => {
                    const checked = participantIds.includes(s.studentId);
                    return (
                      <label
                        key={s.studentId}
                        className="inline-flex items-center gap-1.5 rounded-md border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-xs cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setParticipantIds((prev) =>
                              e.target.checked
                                ? [...prev, s.studentId]
                                : prev.filter((id) => id !== s.studentId)
                            )
                          }
                        />
                        {s.displayName}
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
            <button
              type="submit"
              className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
            >
              Record expense split
            </button>
          </form>

          <form
            onSubmit={handleRecordReimbursement}
            className="rounded-xl border border-neutral-200 bg-white p-5 space-y-3"
          >
            <h3 className="text-base font-medium text-neutral-900 flex items-center gap-2">
              <ArrowRightLeft className="w-4 h-4 text-neutral-700" strokeWidth={1.5} />
              Settle reimbursement
            </h3>
            <select
              required
              value={reimbExpenseId}
              onChange={(e) => setReimbExpenseId(e.target.value)}
              className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm"
            >
              <option value="">-- Select shared expense --</option>
              {expenses
                .filter((e) => e.status === 'recorded')
                .map((e) => (
                  <option key={e.expenseId} value={e.expenseId}>
                    {e.date} · {e.description} ({formatPaise(e.totalAmountPaise)})
                  </option>
                ))}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <select
                required
                value={reimbFromId}
                onChange={(e) => setReimbFromId(e.target.value)}
                className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm"
              >
                <option value="">-- Paying member --</option>
                {students.map((s) => (
                  <option key={s.studentId} value={s.studentId}>
                    {s.displayName}
                  </option>
                ))}
              </select>
              <input
                type="number"
                required
                min="1"
                placeholder="Amount INR"
                value={reimbRupees}
                onChange={(e) => setReimbRupees(e.target.value)}
                className="rounded-lg border border-neutral-200 px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
            >
              Record reimbursement
            </button>

            <div className="pt-2 border-t border-neutral-100">
              <div className="text-xs font-medium text-neutral-600 mb-1">
                Recent reimbursements ({reimbursements.length})
              </div>
              <div className="space-y-1 max-h-28 overflow-y-auto text-xs text-neutral-600">
                {reimbursements.map((r) => (
                  <div key={r.reimbursementId} className="flex justify-between tabular-nums">
                    <span>
                      {r.fromMemberId} → {r.toMemberId}
                    </span>
                    <span className="font-medium text-neutral-900">{formatPaise(r.amountPaise)}</span>
                  </div>
                ))}
              </div>
            </div>
          </form>
        </div>
      )}

      <div className="rounded-xl border border-neutral-200 bg-white overflow-hidden">
        <div className="border-b border-neutral-200 px-5 py-4 flex items-center gap-2">
          <Receipt className="w-4 h-4 text-neutral-700" strokeWidth={1.5} />
          <h2 className="text-base font-medium text-neutral-900">Expenses for {month}</h2>
        </div>
        <div className="divide-y divide-neutral-100">
          {expenses.map((exp) => (
            <div
              key={exp.expenseId}
              className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-sm"
            >
              <div>
                <div className="font-medium text-neutral-900">
                  {exp.description}{' '}
                  {exp.status === 'voided' && (
                    <span className="ml-1 rounded bg-neutral-100 px-1.5 py-0.5 text-[11px] text-neutral-500">
                      Voided
                    </span>
                  )}
                </div>
                <div className="text-xs text-neutral-500">
                  {exp.date} · {exp.category} · Split: {exp.splitType} ({exp.allocations.length}{' '}
                  members)
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-medium text-neutral-900 tabular-nums">
                  {formatPaise(exp.totalAmountPaise)}
                </span>
                {isSuperAdmin && exp.status === 'recorded' && (
                  <button
                    type="button"
                    onClick={() => handleVoidExpense(exp.expenseId)}
                    className="rounded border border-neutral-200 px-2 py-1 text-xs text-neutral-600 hover:bg-neutral-50"
                  >
                    Void
                  </button>
                )}
              </div>
            </div>
          ))}
          {expenses.length === 0 && (
            <div className="px-5 py-6 text-center text-sm text-neutral-500">
              No shared expenses found for {month}.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SharedExpensesPage;
