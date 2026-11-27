import React, { useCallback, useEffect, useState } from 'react';
import { KeyRound, ShieldCheck, CheckCircle2, AlertCircle } from 'lucide-react';
import { apiClient } from '../../services/apiClient';
import { useAuth } from '../../context/AuthContext';
import { useRealtimeDomainEvents } from '../../lib/socket';
import { RoomRecord, StudentRecord } from '../../types';
import { createIdempotencyKey, formatPaise, getTodayIST, rupeeInputToPaise } from '../../utils/plates';

export const AdminStaysPage: React.FC = () => {
  const { isSuperAdmin } = useAuth();
  const [stays, setStays] = useState<any[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [rooms, setRooms] = useState<RoomRecord[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  // Admit student
  const [memberId, setMemberId] = useState('');
  const [roomId, setRoomId] = useState('');
  const [joinedOn, setJoinedOn] = useState(getTodayIST());
  const [depositRupees, setDepositRupees] = useState('5000');

  // Deposit tx form
  const [txStayId, setTxStayId] = useState('');
  const [txType, setTxType] = useState<'RECEIPT' | 'DEDUCTION' | 'REFUND' | 'FORFEITURE'>('RECEIPT');
  const [txRupees, setTxRupees] = useState('5000');
  const [txNote, setTxNote] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [stayRes, stRes, rRes] = await Promise.all([
        apiClient.get<{ success: boolean; data: any[] }>('/stays'),
        apiClient.get<{ success: boolean; data: StudentRecord[] }>('/students'),
        apiClient.get<{ success: boolean; data: RoomRecord[] }>('/room-fees/rooms'),
      ]);
      if (stayRes.success) setStays(stayRes.data || []);
      if (stRes.success) setStudents(stRes.data || []);
      if (rRes.success) setRooms(rRes.data || []);
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Failed to load stays.' });
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useRealtimeDomainEvents(['stay:updated', 'deposit:updated'], () => {
    void loadAll();
  });

  const handleAdmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiClient.post('/stays', {
        memberId,
        roomId,
        joinedOn,
        depositRequired: rupeeInputToPaise(depositRupees) > 0,
        expectedDepositPaise: rupeeInputToPaise(depositRupees),
      });
      setFeedback({ type: 'success', message: 'Hostel stay admitted cleanly.' });
      await loadAll();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Failed to admit student.' });
    }
  };

  const handleDepositTx = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiClient.post(`/stays/${txStayId}/deposit/transactions`, {
        txType,
        txDate: getTodayIST(),
        amountPaise: rupeeInputToPaise(txRupees),
        method: 'upi',
        note: txNote.trim() || undefined,
        idempotencyKey: createIdempotencyKey('dep'),
      });
      setTxNote('');
      setFeedback({ type: 'success', message: `Deposit ${txType.toLowerCase()} recorded.` });
      await loadAll();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Deposit transaction failed.' });
    }
  };

  const handleCheckoutAction = async (stayId: string, action: 'review' | 'cancel' | 'finalize') => {
    setFeedback(null);
    try {
      if (action === 'review') {
        await apiClient.post(`/stays/${stayId}/checkout-review`);
      } else if (action === 'cancel') {
        await apiClient.post(`/stays/${stayId}/cancel-checkout`, { reason: 'Admin cancelled' });
      } else {
        await apiClient.post(`/stays/${stayId}/finalize-checkout`, {
          actualLeftOn: getTodayIST(),
          deductionsPaise: 0,
          refundedPaise: 0,
          refundMethod: 'upi',
        });
      }
      setFeedback({ type: 'success', message: `Stay updated (${action}).` });
      await loadAll();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || `Action '${action}' failed.` });
    }
  };

  const studentName = (id: string) =>
    students.find((s) => s.studentId === id)?.displayName || id;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-medium tracking-tight text-neutral-900">
          Hostel stays & security deposits
        </h1>
        <p className="mt-1 text-sm text-neutral-600">
          Admit students to rooms, manage refundable security deposits, review checkout requests, and issue clearance PDFs.
        </p>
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleAdmit}
          className="rounded-xl border border-neutral-200 bg-white p-5 space-y-3"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-neutral-700" strokeWidth={1.5} />
            <h2 className="text-base font-medium text-neutral-900">Admit new hostel stay</h2>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <select
              required
              value={memberId}
              onChange={(e) => setMemberId(e.target.value)}
              className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm"
            >
              <option value="">-- Select student --</option>
              {students.map((s) => (
                <option key={s.studentId} value={s.studentId}>
                  {s.displayName}
                </option>
              ))}
            </select>
            <select
              required
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm"
            >
              <option value="">-- Select room --</option>
              {rooms.map((r) => (
                <option key={r.roomId} value={r.roomId}>
                  Room {r.roomNumber}
                </option>
              ))}
            </select>
            <input
              type="date"
              required
              value={joinedOn}
              onChange={(e) => setJoinedOn(e.target.value)}
              className="rounded-lg border border-neutral-200 px-3 py-2 text-sm tabular-nums"
            />
            <input
              type="number"
              min="0"
              placeholder="Expected deposit INR"
              value={depositRupees}
              onChange={(e) => setDepositRupees(e.target.value)}
              className="rounded-lg border border-neutral-200 px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
          >
            Admit stay
          </button>
        </form>

        <form
          onSubmit={handleDepositTx}
          className="rounded-xl border border-neutral-200 bg-white p-5 space-y-3"
        >
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-neutral-700" strokeWidth={1.5} />
            <h2 className="text-base font-medium text-neutral-900">
              Record security deposit transaction
            </h2>
          </div>
          <select
            required
            value={txStayId}
            onChange={(e) => setTxStayId(e.target.value)}
            className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm"
          >
            <option value="">-- Select stay --</option>
            {stays.map((st) => (
              <option key={st.stayId} value={st.stayId}>
                {studentName(st.memberId)} · {st.status} ({st.joinedOn})
              </option>
            ))}
          </select>
          <div className="grid grid-cols-3 gap-3">
            <select
              value={txType}
              onChange={(e) => setTxType(e.target.value as any)}
              className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm"
            >
              <option value="RECEIPT">Receipt (+)</option>
              <option value="DEDUCTION">Deduction (-)</option>
              <option value="REFUND">Refund (-)</option>
              <option value="FORFEITURE">Forfeiture (-)</option>
            </select>
            <input
              type="number"
              required
              min="1"
              placeholder="INR"
              value={txRupees}
              onChange={(e) => setTxRupees(e.target.value)}
              className="rounded-lg border border-neutral-200 px-3 py-2 text-sm tabular-nums"
            />
            <input
              type="text"
              placeholder="Note"
              value={txNote}
              onChange={(e) => setTxNote(e.target.value)}
              className="rounded-lg border border-neutral-200 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
          >
            Post deposit entry
          </button>
        </form>
      </div>

      <div className="rounded-xl border border-neutral-200 bg-white overflow-x-auto">
        <table className="min-w-full divide-y divide-neutral-200 text-sm">
          <thead className="bg-neutral-50 text-left text-xs font-medium text-neutral-600">
            <tr>
              <th className="px-4 py-3">Student</th>
              <th className="px-4 py-3">Joined</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Deposit held</th>
              <th className="px-4 py-3 text-right">Workflow actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {stays.map((st) => (
              <tr key={st.stayId}>
                <td className="px-4 py-3 font-medium text-neutral-900">{studentName(st.memberId)}</td>
                <td className="px-4 py-3 text-neutral-700 tabular-nums">{st.joinedOn}</td>
                <td className="px-4 py-3 text-xs font-medium text-neutral-800">{st.status}</td>
                <td className="px-4 py-3 text-neutral-900 tabular-nums">
                  {formatPaise(st.depositHeldBalancePaise ?? 0)}
                </td>
                <td className="px-4 py-3 text-right space-x-2">
                  {st.status === 'CHECKOUT_REQUESTED' && (
                    <button
                      type="button"
                      onClick={() => handleCheckoutAction(st.stayId, 'review')}
                      className="rounded border border-neutral-200 px-2.5 py-1 text-xs font-medium hover:bg-neutral-50"
                    >
                      Move to review
                    </button>
                  )}
                  {(st.status === 'CHECKOUT_REQUESTED' || st.status === 'CHECKOUT_PENDING') && (
                    <button
                      type="button"
                      onClick={() => handleCheckoutAction(st.stayId, 'cancel')}
                      className="rounded border border-neutral-200 px-2.5 py-1 text-xs font-medium hover:bg-neutral-50"
                    >
                      Cancel
                    </button>
                  )}
                  {isSuperAdmin && st.status !== 'CHECKED_OUT' && (
                    <button
                      type="button"
                      onClick={() => handleCheckoutAction(st.stayId, 'finalize')}
                      className="rounded bg-neutral-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-neutral-800"
                    >
                      Finalize checkout
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {stays.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-sm text-neutral-500">
                  No hostel stays admitted yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default AdminStaysPage;
