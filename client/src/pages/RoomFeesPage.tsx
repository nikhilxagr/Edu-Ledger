import React, { useCallback, useEffect, useState } from 'react';
import { BedDouble, IndianRupee, Calendar, CreditCard, ExternalLink } from 'lucide-react';
import { apiClient } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';
import { useRealtimeDomainEvents } from '../lib/socket';
import { StudentRecord } from '../types';
import { formatPaise, getCurrentMonthIST } from '../utils/plates';
import { PwaStatusBanners } from '../components/pwa/PwaStatusBanners';

export const RoomFeesPage: React.FC = () => {
  const { isAdmin, memberId: authMemberId } = useAuth();
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [selectedMemberId, setSelectedMemberId] = useState<string>(authMemberId || '');
  const [month, setMonth] = useState<string>(getCurrentMonthIST());
  const [overview, setOverview] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

  const loadOverview = useCallback(async () => {
    if (!selectedMemberId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ month });
      if (isAdmin) qs.set('memberId', selectedMemberId);
      const res = await apiClient.get<{ success: boolean; data: any }>(
        `/room-fees/me?${qs.toString()}`
      );
      if (res.success) setOverview(res.data);
    } catch (err: any) {
      setError(err?.message || 'Unable to load room fee details.');
    } finally {
      setLoading(false);
    }
  }, [selectedMemberId, month, isAdmin]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useRealtimeDomainEvents(['room-fees:updated', 'payment:updated', 'stay:updated'], () => {
    void loadOverview();
  });

  const currentCharge = overview?.currentCharge;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      <PwaStatusBanners />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-medium tracking-tight text-neutral-900">
            Room fees & accommodation
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            Active room allotment, monthly charges, adjustments, and verified rent payments.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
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
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-sm text-neutral-900 tabular-nums"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {!selectedMemberId && !loading ? (
        <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-600">
          No linked student profile is attached to this account. Ask an administrator to link or assign your room.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-neutral-200 bg-white p-5">
              <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
                <span>Assigned room</span>
                <BedDouble className="w-4 h-4 text-neutral-600" strokeWidth={1.5} />
              </div>
              <div className="mt-2 text-xl font-medium text-neutral-900">
                {overview?.currentRoom
                  ? `Room ${overview.currentRoom.roomNumber}`
                  : 'Not assigned'}
              </div>
              <div className="mt-1 text-xs text-neutral-500">
                {overview?.currentRoom
                  ? `Floor ${overview.currentRoom.floor} · Base ${formatPaise(
                      overview.currentRoom.baseMonthlyFeePaise
                    )}/mo`
                  : 'No active room assignment for selected cycle'}
              </div>
            </div>

            <div className="rounded-xl border border-neutral-200 bg-white p-5">
              <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
                <span>Active fee plan</span>
                <Calendar className="w-4 h-4 text-neutral-600" strokeWidth={1.5} />
              </div>
              <div className="mt-2 text-xl font-medium text-neutral-900 tabular-nums">
                {overview?.currentPlan
                  ? formatPaise(overview.currentPlan.monthlyFeePaise)
                  : '—'}
              </div>
              <div className="mt-1 text-xs text-neutral-500">
                {overview?.currentPlan
                  ? `Due day ${overview.currentPlan.dueDayOfMonth} · Since ${overview.currentPlan.effectiveFrom}`
                  : 'Pending individual fee plan'}
              </div>
            </div>

            <div className="rounded-xl border border-neutral-200 bg-white p-5">
              <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
                <span>Balance due ({month})</span>
                <IndianRupee className="w-4 h-4 text-neutral-600" strokeWidth={1.5} />
              </div>
              <div className="mt-2 text-xl font-medium text-neutral-900 tabular-nums">
                {currentCharge ? formatPaise(currentCharge.remainingAmountPaise) : '₹0'}
              </div>
              <div className="mt-1 flex items-center justify-between text-xs text-neutral-500">
                <span>
                  {currentCharge
                    ? `Net ${formatPaise(currentCharge.netAmountPaise)} · Paid ${formatPaise(
                        currentCharge.paidAmountPaise
                      )}`
                    : 'No charge issued for month'}
                </span>
              </div>
            </div>
          </div>

          {overview?.upiUri && currentCharge?.remainingAmountPaise > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-neutral-200 bg-neutral-50 px-5 py-4">
              <div>
                <div className="text-sm font-medium text-neutral-900">
                  Pay room rent to {overview.settings?.recipientName || 'Hostel Receiver'}
                </div>
                <div className="text-xs text-neutral-600">
                  UPI ID: {overview.settings?.upiId} · Due by {currentCharge.dueDate}
                </div>
              </div>
              <a
                href={overview.upiUri}
                className="inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
              >
                <CreditCard className="w-4 h-4" strokeWidth={1.5} />
                Pay {formatPaise(currentCharge.remainingAmountPaise)} via UPI
                <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
              </a>
            </div>
          )}

          <div className="rounded-xl border border-neutral-200 bg-white overflow-hidden">
            <div className="border-b border-neutral-200 px-5 py-4 flex items-center justify-between">
              <h2 className="text-base font-medium text-neutral-900">Monthly room charge ledger</h2>
              {loading && <span className="text-xs text-neutral-500">Syncing...</span>}
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-neutral-200 text-sm">
                <thead className="bg-neutral-50 text-left text-xs font-medium text-neutral-600">
                  <tr>
                    <th className="px-4 py-3">Month</th>
                    <th className="px-4 py-3">Room</th>
                    <th className="px-4 py-3">Base</th>
                    <th className="px-4 py-3">Adj.</th>
                    <th className="px-4 py-3">Net</th>
                    <th className="px-4 py-3">Paid</th>
                    <th className="px-4 py-3">Remaining</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {(overview?.history || []).map((row: any) => (
                    <tr key={row.chargeId}>
                      <td className="px-4 py-3 font-medium text-neutral-900 tabular-nums">{row.month}</td>
                      <td className="px-4 py-3 text-neutral-700">{row.roomNumber}</td>
                      <td className="px-4 py-3 text-neutral-700 tabular-nums">{formatPaise(row.baseAmountPaise)}</td>
                      <td className="px-4 py-3 text-neutral-700 tabular-nums">{formatPaise(row.adjustmentTotalPaise)}</td>
                      <td className="px-4 py-3 font-medium text-neutral-900 tabular-nums">{formatPaise(row.netAmountPaise)}</td>
                      <td className="px-4 py-3 text-emerald-700 tabular-nums">{formatPaise(row.paidAmountPaise)}</td>
                      <td className="px-4 py-3 text-neutral-900 tabular-nums">{formatPaise(row.remainingAmountPaise)}</td>
                      <td className="px-4 py-3">
                        <span className="rounded border border-neutral-200 bg-neutral-50 px-2 py-0.5 text-xs font-medium text-neutral-800 capitalize">
                          {row.paymentStatus}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {(!overview?.history || overview.history.length === 0) && (
                    <tr>
                      <td colSpan={8} className="px-4 py-6 text-center text-sm text-neutral-500">
                        No room charges issued yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default RoomFeesPage;
