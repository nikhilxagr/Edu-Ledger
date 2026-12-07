import React, { useState, useEffect, useCallback } from 'react';
import {
  PlusCircle,
  Edit2,
  ShieldCheck,
  CheckCircle,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { useDemoData } from '../../context/DemoDataContext';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Modal } from '../../components/ui/Modal';
import { CurrencyDisplay } from '../../components/ui/CurrencyDisplay';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { HostelPaymentStatus } from '../../types';
import { formatINR } from '../../utils/currency';
import { apiClient } from '../../services/apiClient';
import { RoomRegistryPanel } from '../../components/admin/RoomRegistryPanel';
import { invalidateAllLedgerQueries } from '../../lib/queryClient';
import { useRealtimeDomainEvents } from '../../lib/socket';

interface ApiHostelFeeRecord {
  _id: string;
  billingPeriod: string;
  amountPaise: number;
  status: HostelPaymentStatus;
  dueDate?: string;
  paidDate?: string;
  receiptReference?: string;
  remarks?: string;
  isOverridden?: boolean;
  createdAt?: string;
}

export const HostelFeeManagementPage: React.FC = () => {
  const {
    activePeriod,
    periodConfigs,
    hostelSchedules,
    updateHostelFee,
    addHostelFeeSchedule,
    appSettings,
  } = useDemoData();

  const currentConfig = periodConfigs[activePeriod];
  const currentSnapshot = currentConfig?.hostelFeeSnapshot || {
    rate: appSettings.defaultHostelFee,
    paymentStatus: 'pending' as HostelPaymentStatus,
  };

  // Backend state
  const [activeView, setActiveView] = useState<'registry' | 'legacy'>('registry');
  const [dbRecords, setDbRecords] = useState<ApiHostelFeeRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // State for Edit Monthly Fee Modal
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editRate, setEditRate] = useState<string>(String(currentSnapshot.rate));
  const [editStatus, setEditStatus] = useState<HostelPaymentStatus>(currentSnapshot.paymentStatus);
  const [editRemarks, setEditRemarks] = useState<string>(currentSnapshot.remarks || '');
  const [submitting, setSubmitting] = useState(false);

  // State for Add Schedule Modal
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [schedPeriod, setSchedPeriod] = useState('2026-12');
  const [schedRate, setSchedRate] = useState<string>('2600');
  const [schedNotes, setSchedNotes] = useState('Default room accommodation rate for new term');

  const fetchHostelFees = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiClient.get<{ success: boolean; data: { records: ApiHostelFeeRecord[] } }>(
        '/admin/hostel-fees'
      );
      if (res.success && res.data?.records) {
        setDbRecords(res.data.records);
      }
    } catch {
      // Graceful offline fallback: continue using local demo state
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHostelFees();
  }, [fetchHostelFees]);

  useRealtimeDomainEvents(['hostel-fees:updated', 'room-fees:updated'], () => {
    void fetchHostelFees();
  });

  // Find if backend has a record for activePeriod
  const activeDbRecord = dbRecords.find((r) => r.billingPeriod === activePeriod);
  const displayedRate = activeDbRecord ? activeDbRecord.amountPaise / 100 : currentSnapshot.rate;
  const displayedStatus = activeDbRecord ? activeDbRecord.status : currentSnapshot.paymentStatus;
  const displayedRemarks = activeDbRecord ? activeDbRecord.remarks : currentSnapshot.remarks;
  const displayedReceipt = activeDbRecord ? activeDbRecord.receiptReference : currentSnapshot.receiptNumber;

  const handleOpenEdit = () => {
    setEditRate(String(displayedRate));
    setEditStatus(displayedStatus);
    setEditRemarks(displayedRemarks || '');
    setEditModalOpen(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericRate = editRate.trim() === '' ? NaN : Number(editRate);
    if (!Number.isFinite(numericRate) || numericRate < 0) {
      setFeedback({ type: 'error', message: 'Please enter a valid hostel rate.' });
      return;
    }
    setSubmitting(true);
    setFeedback(null);

    try {
      if (activeDbRecord) {
        await apiClient.patch(`/admin/hostel-fees/${activeDbRecord._id}`, {
          amountPaise: Math.round(numericRate * 100),
          status: editStatus,
          remarks: editRemarks,
        });
      } else {
        await apiClient.post('/admin/hostel-fees', {
          billingPeriod: activePeriod,
          amountPaise: Math.round(numericRate * 100),
          status: editStatus,
          remarks: editRemarks,
        });
      }
      setFeedback({ type: 'success', message: `Hostel fee record for ${activePeriod} updated successfully.` });
      void invalidateAllLedgerQueries();
      await fetchHostelFees();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err.message || 'Failed to update hostel fee record on server.',
      });
    } finally {
      // Synchronize demo context so non-admin charts reflect changes immediately
      updateHostelFee(activePeriod, numericRate, editStatus, editRemarks);
      setSubmitting(false);
      setEditModalOpen(false);
    }
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericSchedRate = schedRate.trim() === '' ? NaN : Number(schedRate);
    if (!Number.isFinite(numericSchedRate) || numericSchedRate < 0) {
      setFeedback({ type: 'error', message: 'Please enter a valid schedule rate.' });
      return;
    }
    setSubmitting(true);
    setFeedback(null);

    try {
      await apiClient.post('/admin/hostel-fees', {
        billingPeriod: schedPeriod,
        amountPaise: Math.round(numericSchedRate * 100),
        remarks: schedNotes,
      });
      setFeedback({ type: 'success', message: `Schedule created for ${schedPeriod} at ₹${numericSchedRate}.` });
      void invalidateAllLedgerQueries();
      await fetchHostelFees();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err.message || 'Failed to create schedule on server.',
      });
    } finally {
      addHostelFeeSchedule(schedPeriod, numericSchedRate, schedNotes);
      setSubmitting(false);
      setScheduleModalOpen(false);
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Hostel Accommodation & Room Fees"
        description="Room registry, individual fee plans, monthly charge issuance, and rent ledger"
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              iconLeft={<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />}
              onClick={fetchHostelFees}
            >
              Refresh
            </Button>
            <Button
              variant="outline"
              size="sm"
              iconLeft={<PlusCircle className="w-4 h-4" />}
              onClick={() => setScheduleModalOpen(true)}
            >
              Add Baseline Schedule
            </Button>
            <Button
              variant="primary"
              size="sm"
              iconLeft={<Edit2 className="w-4 h-4" />}
              onClick={handleOpenEdit}
            >
              Update {activePeriod} Record
            </Button>
          </div>
        }
      />

      <div className="inline-flex rounded-lg border border-neutral-200 bg-neutral-50 p-1">
        <button
          type="button"
          onClick={() => setActiveView('registry')}
          className={`rounded-md px-3 py-1.5 text-xs font-medium ${
            activeView === 'registry'
              ? 'bg-neutral-900 text-white'
              : 'text-neutral-600 hover:text-neutral-900'
          }`}
        >
          Room registry & monthly charges
        </button>
        <button
          type="button"
          onClick={() => setActiveView('legacy')}
          className={`rounded-md px-3 py-1.5 text-xs font-medium ${
            activeView === 'legacy'
              ? 'bg-neutral-900 text-white'
              : 'text-neutral-600 hover:text-neutral-900'
          }`}
        >
          Cycle fee schedule
        </button>
      </div>

      {activeView === 'registry' ? (
        <RoomRegistryPanel />
      ) : (
        <>

      {feedback && (
        <div
          className={`p-4 rounded-xl flex items-center gap-3 text-xs border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle className="w-4 h-4 text-emerald-700 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Domain Rule Explanatory Card */}
      <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 flex items-start gap-3 text-xs text-neutral-800">
        <ShieldCheck className="w-5 h-5 text-neutral-700 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <strong className="text-neutral-900 block">Strict Domain Boundary: Accommodation vs Dining</strong>
          <p className="text-neutral-600 text-[11px] leading-relaxed">
            Hostel accommodation fees (defaulting to <strong>₹2,600</strong>) cover room maintenance, power, and facilities. Mess dining charges are maintained under a completely separate ledger. When baseline rates change in the future, past monthly snapshots are preserved immutably.
          </p>
        </div>
      </div>

      {/* Active Period Snapshot Card */}
      <div className="p-6 sm:p-8 rounded-2xl bg-white/95 border border-slate-200 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-slate-100 gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Active Cycle Allotment
              </span>
              <StatusBadge status={displayedStatus} variant={displayedStatus} />
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              Hostel Fee Allotment &bull; {activePeriod}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Room allocation charge for {appSettings.hostelName}
            </p>
          </div>

          <div className="text-right">
            <span className="text-xs text-slate-500 block">Applied Monthly Fee</span>
            <CurrencyDisplay amount={displayedRate} size="2xl" className="text-slate-950 font-black" />
            <span className="text-[11px] text-slate-500 block mt-0.5">
              Default baseline: {formatINR(appSettings.defaultHostelFee)}
            </span>
          </div>
        </div>

        {/* Snapshot Metadata Details */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 shadow-2xs">
            <span className="text-slate-500 block text-[11px] font-semibold uppercase tracking-wider mb-1">Payment Status</span>
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-900 capitalize">{displayedStatus}</span>
              <StatusBadge status={displayedStatus} variant={displayedStatus} />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 shadow-2xs">
            <span className="text-slate-500 block text-[11px] font-semibold uppercase tracking-wider mb-1">Receipt Reference</span>
            <span className="font-mono text-slate-900 font-bold">
              {displayedReceipt || 'Pending SBI Allotment No.'}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 shadow-2xs">
            <span className="text-slate-500 block text-[11px] font-semibold uppercase tracking-wider mb-1">Audit Remarks</span>
            <span className="text-slate-700">
              {displayedRemarks || 'Standard hostel accommodation rate applied.'}
            </span>
          </div>
        </div>
      </div>

      {/* Historical Fee Schedule & Immutability Ledger */}
      <div className="p-6 rounded-2xl bg-white/95 border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Hostel Fee Schedule Archive
            </h2>
            <p className="text-xs text-slate-400">
              Historical baseline fee configurations across academic billing terms
            </p>
          </div>
          <span className="text-xs font-mono text-slate-400">
            {dbRecords.length > 0 ? dbRecords.length : hostelSchedules.length} schedules recorded
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 text-neutral-500 text-[11px]">
                <th className="py-3 px-4 font-medium">Billing period</th>
                <th className="py-3 px-4 font-medium">Monthly rate (INR)</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Schedule notes</th>
                <th className="py-3 px-4 font-medium text-right">Audit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {dbRecords.length > 0
                ? dbRecords.map((rec) => (
                    <tr key={rec._id} className="hover:bg-neutral-50 transition-colors">
                      <td className="py-3.5 px-4 font-semibold text-neutral-900 font-mono tabular-nums">
                        {rec.billingPeriod}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums font-semibold text-neutral-900">
                        {formatINR(rec.amountPaise / 100)}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={rec.status} variant={rec.status} />
                      </td>
                      <td className="py-3.5 px-4 text-neutral-600 max-w-xs truncate">
                        {rec.remarks || 'Standard baseline rate'}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-neutral-100 text-neutral-700 border border-neutral-200">
                          {rec.isOverridden ? 'Adjusted' : 'Baseline'}
                        </span>
                      </td>
                    </tr>
                  ))
                : hostelSchedules.map((sched) => (
                    <tr key={sched.id} className="hover:bg-neutral-50 transition-colors">
                      <td className="py-3.5 px-4 font-semibold text-neutral-900 font-mono tabular-nums">
                        {sched.billingPeriod}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums font-semibold text-neutral-900">
                        {formatINR(sched.monthlyRate)}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status="paid" variant="paid" />
                      </td>
                      <td className="py-3.5 px-4 text-neutral-600 max-w-xs truncate">
                        {sched.notes || 'Standard rate'}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-neutral-100 text-neutral-700 border border-neutral-200">
                          Snapshotted
                        </span>
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Monthly Fee Record Modal */}
      <Modal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title={`Update Hostel Fee &bull; ${activePeriod}`}
        description="Override room fee rate or adjust payment status for this period"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <Input
            label="Accommodation Rate (INR)"
            type="text"
            inputMode="decimal"
            placeholder="2600"
            value={editRate}
            onChange={(e) => {
              const raw = e.target.value;
              if (raw === '' || /^\d*(\.\d{0,2})?$/.test(raw)) {
                setEditRate(raw);
              }
            }}
            helperText="Default baseline is ₹2,600. Modifying this only alters this specific period."
            required
          />

          <Select
            label="Payment Status"
            value={editStatus}
            onChange={(e) => setEditStatus(e.target.value as HostelPaymentStatus)}
            options={[
              { value: 'paid', label: 'Paid (Settled via College Portal)' },
              { value: 'pending', label: 'Pending Payment' },
              { value: 'waived', label: 'Waived / Scholarship' },
            ]}
          />

          <Input
            label="Remarks / Transaction Ref"
            type="text"
            value={editRemarks}
            onChange={(e) => setEditRemarks(e.target.value)}
            placeholder="e.g. Paid via SBI Collect Ref #982312"
          />

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-neutral-200">
            <Button variant="outline" size="sm" type="button" onClick={() => setEditModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit" disabled={submitting}>
              {submitting ? 'Saving...' : 'Save Snapshot'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Baseline Schedule Modal */}
      <Modal
        isOpen={scheduleModalOpen}
        onClose={() => setScheduleModalOpen(false)}
        title="Add Baseline Rate Schedule"
        description="Establish an effective accommodation fee schedule for future academic terms"
      >
        <form onSubmit={handleSaveSchedule} className="space-y-4">
          <Input
            label="Billing Period (YYYY-MM)"
            type="text"
            value={schedPeriod}
            onChange={(e) => setSchedPeriod(e.target.value)}
            placeholder="2026-12"
            required
          />

          <Input
            label="Baseline Monthly Fee (INR)"
            type="text"
            inputMode="decimal"
            placeholder="2600"
            value={schedRate}
            onChange={(e) => {
              const raw = e.target.value;
              if (raw === '' || /^\d*(\.\d{0,2})?$/.test(raw)) {
                setSchedRate(raw);
              }
            }}
            required
          />

          <Input
            label="Schedule Notes"
            type="text"
            value={schedNotes}
            onChange={(e) => setSchedNotes(e.target.value)}
            placeholder="Term notes or revised room allocation tier"
          />

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-neutral-200">
            <Button variant="outline" size="sm" type="button" onClick={() => setScheduleModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit" disabled={submitting}>
              {submitting ? 'Creating...' : 'Create Schedule'}
            </Button>
          </div>
        </form>
      </Modal>
        </>
      )}
    </div>
  );
};
