import React, { useCallback, useEffect, useState } from 'react';
import { BedDouble, CheckCircle2, AlertCircle, Plus, IndianRupee } from 'lucide-react';
import { apiClient } from '../../services/apiClient';
import { useAuth } from '../../context/AuthContext';
import { RoomRecord, StudentRecord } from '../../types';
import {
  createIdempotencyKey,
  formatPaise,
  getCurrentMonthIST,
  getTodayIST,
  rupeeInputToPaise,
} from '../../utils/plates';

export const RoomRegistryPanel: React.FC = () => {
  const { isSuperAdmin } = useAuth();
  const [subTab, setSubTab] = useState<'charges' | 'rooms' | 'assignments' | 'settings'>('charges');
  const [month, setMonth] = useState(getCurrentMonthIST());
  const [rooms, setRooms] = useState<RoomRecord[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [settings, setSettings] = useState<any>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Create room
  const [roomNumber, setRoomNumber] = useState('');
  const [floor, setFloor] = useState('1');
  const [capacity, setCapacity] = useState('2');
  const [baseFeeRupees, setBaseFeeRupees] = useState('2600');

  // Assign room + fee plan
  const [assignMemberId, setAssignMemberId] = useState('');
  const [assignRoomId, setAssignRoomId] = useState('');
  const [planRupees, setPlanRupees] = useState('2600');
  const [dueDay, setDueDay] = useState('5');

  // Record payment
  const [payMemberId, setPayMemberId] = useState('');
  const [payChargeId, setPayChargeId] = useState('');
  const [payRupees, setPayRupees] = useState('');
  const [payMethod, setPayMethod] = useState<'upi' | 'cash' | 'bank_transfer' | 'other'>('upi');
  const [payRef, setPayRef] = useState('');

  // Settings form
  const [recMode, setRecMode] = useState<'hostel_owner' | 'admin_collector'>('hostel_owner');
  const [recName, setRecName] = useState('');
  const [recUpi, setRecUpi] = useState('');
  const [recMobile, setRecMobile] = useState('');
  const [recInstr, setRecInstr] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [rRes, sRes, sumRes, setRes] = await Promise.all([
        apiClient.get<{ success: boolean; data: RoomRecord[] }>('/room-fees/rooms'),
        apiClient.get<{ success: boolean; data: StudentRecord[] }>('/students'),
        apiClient.get<{ success: boolean; data: any }>(`/room-fees/summary/${month}`),
        apiClient.get<{ success: boolean; data: any }>('/room-fees/settings'),
      ]);
      if (rRes.success && rRes.data) setRooms(rRes.data);
      if (sRes.success && sRes.data) setStudents(sRes.data);
      if (sumRes.success && sumRes.data) setSummary(sumRes.data);
      if (setRes.success && setRes.data) {
        setSettings(setRes.data);
        setRecMode(setRes.data.recipientMode || 'hostel_owner');
        setRecName(setRes.data.recipientName || '');
        setRecUpi(setRes.data.upiId || '');
        setRecMobile(setRes.data.receiverMobile || '');
        setRecInstr(setRes.data.instructions || '');
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Failed to load room registry.' });
    }
  }, [month]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiClient.post('/room-fees/rooms', {
        roomNumber: roomNumber.trim(),
        floor: floor.trim(),
        capacity: Number(capacity),
        baseMonthlyFeePaise: rupeeInputToPaise(baseFeeRupees),
      });
      setRoomNumber('');
      setFeedback({ type: 'success', message: 'Room created in registry.' });
      await loadAll();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Room creation failed.' });
    }
  };

  const handleAssignAndPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      const today = getTodayIST();
      await apiClient.post('/room-fees/assignments', {
        memberId: assignMemberId,
        roomId: assignRoomId,
        effectiveFrom: today,
      });
      await apiClient.post('/room-fees/plans', {
        memberId: assignMemberId,
        monthlyFeePaise: rupeeInputToPaise(planRupees),
        dueDayOfMonth: Number(dueDay),
        effectiveFrom: today,
      });
      setFeedback({ type: 'success', message: 'Room assignment and individual fee plan saved.' });
      await loadAll();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Assignment failed.' });
    }
  };

  const handleIssueCharges = async () => {
    setFeedback(null);
    try {
      const res = await apiClient.post<{ success: boolean; data: { createdCount: number; skippedCount: number } }>(
        '/room-fees/charges/issue',
        { month }
      );
      setFeedback({
        type: 'success',
        message: `Charges issued for ${month}: ${res.data?.createdCount ?? 0} created, ${
          res.data?.skippedCount ?? 0
        } already issued.`,
      });
      await loadAll();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Charge issuance failed.' });
    }
  };

  const handleRecordRoomPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiClient.post('/room-fees/payments', {
        chargeId: payChargeId,
        memberId: payMemberId,
        amountPaise: rupeeInputToPaise(payRupees),
        method: payMethod,
        reference: payRef.trim() || undefined,
        idempotencyKey: createIdempotencyKey('rmpay'),
      });
      setPayRupees('');
      setPayRef('');
      setFeedback({ type: 'success', message: 'Room fee payment recorded.' });
      await loadAll();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Payment recording failed.' });
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiClient.put('/room-fees/settings', {
        recipientMode: recMode,
        recipientName: recName.trim(),
        upiId: recUpi.trim() || null,
        receiverMobile: recMobile.trim() || null,
        instructions: recInstr.trim(),
      });
      setFeedback({ type: 'success', message: 'Room recipient UPI settings updated.' });
      await loadAll();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Failed to update settings.' });
    }
  };

  const charges = summary?.charges || [];

  return (
    <div className="space-y-6">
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

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-neutral-200 bg-neutral-50 p-1">
          {(
            [
              { id: 'charges', label: 'Monthly charges & payments' },
              { id: 'rooms', label: 'Rooms' },
              { id: 'assignments', label: 'Assignments & fee plans' },
              { id: 'settings', label: 'Recipient settings' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                subTab === t.id ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-sm tabular-nums text-neutral-900"
        />
      </div>

      {subTab === 'charges' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-neutral-200 bg-white p-5">
            <div>
              <h3 className="text-base font-medium text-neutral-900">
                Room charges for {month}
              </h3>
              <p className="text-xs text-neutral-500">
                Net issued: {formatPaise(summary?.totals?.netPaise ?? 0)} · Collected:{' '}
                {formatPaise(summary?.totals?.paidPaise ?? 0)} · Remaining:{' '}
                {formatPaise(summary?.totals?.remainingPaise ?? 0)}
              </p>
            </div>
            <button
              type="button"
              onClick={handleIssueCharges}
              className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
            >
              Issue monthly charges
            </button>
          </div>

          <form
            onSubmit={handleRecordRoomPayment}
            className="rounded-xl border border-neutral-200 bg-white p-5 space-y-3"
          >
            <h4 className="text-sm font-medium text-neutral-900 flex items-center gap-2">
              <IndianRupee className="w-4 h-4 text-neutral-700" strokeWidth={1.5} />
              Record verified room payment
            </h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <select
                required
                value={payChargeId}
                onChange={(e) => {
                  const chosen = charges.find((c: any) => c.chargeId === e.target.value);
                  setPayChargeId(e.target.value);
                  if (chosen) {
                    setPayMemberId(chosen.memberId);
                    setPayRupees(String(Math.max(1, Math.round(chosen.remainingAmountPaise / 100))));
                  }
                }}
                className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 sm:col-span-2"
              >
                <option value="">-- Select unpaid room charge --</option>
                {charges
                  .filter((c: any) => c.remainingAmountPaise > 0 && c.status !== 'cancelled')
                  .map((c: any) => (
                    <option key={c.chargeId} value={c.chargeId}>
                      {c.memberName || c.memberId} · Room {c.roomNumber} · Due {formatPaise(c.remainingAmountPaise)}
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
                className="rounded-lg border border-neutral-200 px-3 py-2 text-sm tabular-nums text-neutral-900"
              />
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as any)}
                className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900"
              >
                <option value="upi">UPI</option>
                <option value="cash">Cash</option>
                <option value="bank_transfer">Bank transfer</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="text"
                placeholder="UTR / receipt reference"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                className="flex-1 rounded-lg border border-neutral-200 px-3 py-2 text-sm text-neutral-900"
              />
              <button
                type="submit"
                className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
              >
                Record room payment
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-neutral-200 bg-white overflow-x-auto">
            <table className="min-w-full divide-y divide-neutral-200 text-sm">
              <thead className="bg-neutral-50 text-left text-xs font-medium text-neutral-600">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Room</th>
                  <th className="px-4 py-3">Net</th>
                  <th className="px-4 py-3">Paid</th>
                  <th className="px-4 py-3">Remaining</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {charges.map((c: any) => (
                  <tr key={c.chargeId}>
                    <td className="px-4 py-3 font-medium text-neutral-900">{c.memberName || c.memberId}</td>
                    <td className="px-4 py-3 text-neutral-700">{c.roomNumber}</td>
                    <td className="px-4 py-3 text-neutral-900 tabular-nums">{formatPaise(c.netAmountPaise)}</td>
                    <td className="px-4 py-3 text-emerald-700 tabular-nums">{formatPaise(c.paidAmountPaise)}</td>
                    <td className="px-4 py-3 text-neutral-900 tabular-nums">{formatPaise(c.remainingAmountPaise)}</td>
                    <td className="px-4 py-3 capitalize text-xs font-medium text-neutral-700">
                      {c.paymentStatus}
                    </td>
                  </tr>
                ))}
                {charges.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-sm text-neutral-500">
                      No room charges issued for {month}.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'rooms' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleCreateRoom}
            className="rounded-xl border border-neutral-200 bg-white p-5 space-y-4"
          >
            <h3 className="text-base font-medium text-neutral-900 flex items-center gap-2">
              <Plus className="w-4 h-4" strokeWidth={1.5} />
              Add room to registry
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Room number</label>
                <input
                  type="text"
                  required
                  value={roomNumber}
                  onChange={(e) => setRoomNumber(e.target.value)}
                  placeholder="e.g. 204"
                  className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm text-neutral-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Floor</label>
                <input
                  type="text"
                  required
                  value={floor}
                  onChange={(e) => setFloor(e.target.value)}
                  className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm text-neutral-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Capacity</label>
                <input
                  type="number"
                  required
                  min="1"
                  max="12"
                  value={capacity}
                  onChange={(e) => setCapacity(e.target.value)}
                  className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm text-neutral-900 tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Base monthly rent (INR)
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  value={baseFeeRupees}
                  onChange={(e) => setBaseFeeRupees(e.target.value)}
                  className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm text-neutral-900 tabular-nums"
                />
              </div>
            </div>
            <button
              type="submit"
              className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
            >
              Save room
            </button>
          </form>

          <div className="rounded-xl border border-neutral-200 bg-white overflow-hidden">
            <div className="border-b border-neutral-200 px-5 py-3.5 flex items-center gap-2">
              <BedDouble className="w-4 h-4 text-neutral-700" strokeWidth={1.5} />
              <h3 className="text-sm font-medium text-neutral-900">Registered rooms ({rooms.length})</h3>
            </div>
            <div className="divide-y divide-neutral-100">
              {rooms.map((r) => (
                <div key={r.roomId} className="flex items-center justify-between px-5 py-3 text-sm">
                  <div>
                    <div className="font-medium text-neutral-900">
                      Room {r.roomNumber} · Floor {r.floor}
                    </div>
                    <div className="text-xs text-neutral-500">Capacity: {r.capacity} beds</div>
                  </div>
                  <div className="font-medium text-neutral-900 tabular-nums">
                    {formatPaise(r.baseMonthlyFeePaise)}/mo
                  </div>
                </div>
              ))}
              {rooms.length === 0 && (
                <div className="px-5 py-6 text-center text-sm text-neutral-500">No rooms created yet.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {subTab === 'assignments' && (
        <form
          onSubmit={handleAssignAndPlan}
          className="rounded-xl border border-neutral-200 bg-white p-5 space-y-4 max-w-2xl"
        >
          <h3 className="text-base font-medium text-neutral-900">
            Assign student to room & set individual fee plan
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">Student</label>
              <select
                required
                value={assignMemberId}
                onChange={(e) => setAssignMemberId(e.target.value)}
                className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900"
              >
                <option value="">-- Select student --</option>
                {students.map((s) => (
                  <option key={s.studentId} value={s.studentId}>
                    {s.displayName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">Room</label>
              <select
                required
                value={assignRoomId}
                onChange={(e) => {
                  const room = rooms.find((r) => r.roomId === e.target.value);
                  setAssignRoomId(e.target.value);
                  if (room) setPlanRupees(String(Math.round(room.baseMonthlyFeePaise / 100)));
                }}
                className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900"
              >
                <option value="">-- Select room --</option>
                {rooms.map((r) => (
                  <option key={r.roomId} value={r.roomId}>
                    Room {r.roomNumber} ({formatPaise(r.baseMonthlyFeePaise)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">
                Individual monthly fee (INR)
              </label>
              <input
                type="number"
                required
                min="0"
                value={planRupees}
                onChange={(e) => setPlanRupees(e.target.value)}
                className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm text-neutral-900 tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">Due day (1-28)</label>
              <input
                type="number"
                required
                min="1"
                max="28"
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
                className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm text-neutral-900 tabular-nums"
              />
            </div>
          </div>
          <button
            type="submit"
            className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
          >
            Save assignment & fee plan
          </button>
        </form>
      )}

      {subTab === 'settings' && (
        <form
          onSubmit={handleSaveSettings}
          className="rounded-xl border border-neutral-200 bg-white p-5 space-y-4 max-w-2xl"
        >
          <h3 className="text-base font-medium text-neutral-900">
            Room payment recipient configuration
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">Recipient mode</label>
              <select
                value={recMode}
                disabled={!isSuperAdmin}
                onChange={(e) => setRecMode(e.target.value as any)}
                className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900"
              >
                <option value="hostel_owner">Hostel owner</option>
                <option value="admin_collector">Admin collector</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">Recipient name</label>
              <input
                type="text"
                required
                disabled={!isSuperAdmin}
                value={recName}
                onChange={(e) => setRecName(e.target.value)}
                className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm text-neutral-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">UPI ID</label>
              <input
                type="text"
                disabled={!isSuperAdmin}
                value={recUpi}
                onChange={(e) => setRecUpi(e.target.value)}
                placeholder="warden@upi"
                className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm text-neutral-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">Mobile</label>
              <input
                type="text"
                disabled={!isSuperAdmin}
                value={recMobile}
                onChange={(e) => setRecMobile(e.target.value)}
                className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm text-neutral-900"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">Instructions</label>
            <input
              type="text"
              disabled={!isSuperAdmin}
              value={recInstr}
              onChange={(e) => setRecInstr(e.target.value)}
              className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm text-neutral-900"
            />
          </div>
          {isSuperAdmin ? (
            <button
              type="submit"
              className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
            >
              Update recipient settings
            </button>
          ) : (
            <p className="text-xs text-neutral-500">
              Only Super Admin can change room payment UPI recipient settings. Current receiver: {settings?.recipientName}.
            </p>
          )}
        </form>
      )}
    </div>
  );
};
