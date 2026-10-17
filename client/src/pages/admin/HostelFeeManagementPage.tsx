import React, { useState } from 'react';
import {
  PlusCircle,
  Edit2,
  ShieldCheck,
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

  // State for Edit Monthly Fee Modal
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editRate, setEditRate] = useState<number>(currentSnapshot.rate);
  const [editStatus, setEditStatus] = useState<HostelPaymentStatus>(currentSnapshot.paymentStatus);
  const [editRemarks, setEditRemarks] = useState<string>(currentSnapshot.remarks || '');

  // State for Add Schedule Modal
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [schedPeriod, setSchedPeriod] = useState('2026-12');
  const [schedRate, setSchedRate] = useState(2600);
  const [schedNotes, setSchedNotes] = useState('Default room accommodation rate for new term');

  const handleOpenEdit = () => {
    setEditRate(currentSnapshot.rate);
    setEditStatus(currentSnapshot.paymentStatus);
    setEditRemarks(currentSnapshot.remarks || '');
    setEditModalOpen(true);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    updateHostelFee(activePeriod, editRate, editStatus, editRemarks);
    setEditModalOpen(false);
  };

  const handleSaveSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    addHostelFeeSchedule(schedPeriod, schedRate, schedNotes);
    setScheduleModalOpen(false);
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Hostel Accommodation Fee Management"
        description="Independent shelter & utility accounting &bull; Default baseline: ₹2,600/month &bull; Historical immutability enforced"
        actions={
          <div className="flex items-center gap-2">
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

      {/* Domain Rule Explanatory Card */}
      <div className="p-4 rounded-2xl bg-indigo-950/30 border border-indigo-800/40 flex items-start gap-3 text-xs text-indigo-300">
        <ShieldCheck className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <strong className="text-slate-100 block">Strict Domain Boundary: Accommodation vs Dining</strong>
          <p className="text-slate-300 text-[11px] leading-relaxed">
            Hostel accommodation fees (defaulting to <strong>₹2,600</strong>) cover room maintenance, power, and facilities. Mess dining charges are maintained under a completely separate ledger. When baseline rates change in the future, past monthly snapshots are preserved immutably.
          </p>
        </div>
      </div>

      {/* Active Period Snapshot Card */}
      <div className="p-6 sm:p-8 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-slate-800 gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Active Cycle Allotment
              </span>
              <StatusBadge status={currentSnapshot.paymentStatus} variant={currentSnapshot.paymentStatus} />
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-100">
              Hostel Fee Allotment &bull; {activePeriod}
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Room allocation charge for {appSettings.hostelName}
            </p>
          </div>

          <div className="text-right">
            <span className="text-xs text-slate-400 block">Applied Monthly Fee</span>
            <CurrencyDisplay amount={currentSnapshot.rate} size="2xl" className="text-indigo-400" />
            <span className="text-[11px] text-slate-500 block mt-0.5">
              Default baseline: {formatINR(appSettings.defaultHostelFee)}
            </span>
          </div>
        </div>

        {/* Snapshot Metadata Details */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800">
            <span className="text-slate-500 block text-[11px] mb-1">Payment Status</span>
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-200 capitalize">{currentSnapshot.paymentStatus}</span>
              <StatusBadge status={currentSnapshot.paymentStatus} variant={currentSnapshot.paymentStatus} />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800">
            <span className="text-slate-500 block text-[11px] mb-1">Receipt Reference</span>
            <span className="font-mono text-slate-200 font-bold">
              {currentSnapshot.receiptNumber || 'Pending SBI Allotment No.'}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800">
            <span className="text-slate-500 block text-[11px] mb-1">Audit Remarks</span>
            <span className="text-slate-300">
              {currentSnapshot.remarks || 'Standard hostel accommodation rate applied.'}
            </span>
          </div>
        </div>
      </div>

      {/* Historical Fee Schedule & Immutability Ledger */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-100">
              Hostel Fee Schedule Archive
            </h2>
            <p className="text-xs text-slate-400">
              Historical baseline fee configurations across academic billing terms
            </p>
          </div>
          <span className="text-xs font-mono text-slate-400">
            {hostelSchedules.length} schedules recorded
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4 font-semibold">Billing Period</th>
                <th className="py-3 px-4 font-semibold">Monthly Rate (INR)</th>
                <th className="py-3 px-4 font-semibold">Effective Date</th>
                <th className="py-3 px-4 font-semibold">Schedule Notes</th>
                <th className="py-3 px-4 font-semibold text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {hostelSchedules.map((sched) => (
                <tr key={sched.id} className="hover:bg-slate-800/30 transition">
                  <td className="py-3.5 px-4 font-bold text-slate-200">
                    {sched.billingPeriod}
                  </td>
                  <td className="py-3.5 px-4 font-mono font-bold text-indigo-400">
                    {formatINR(sched.monthlyRate)}
                  </td>
                  <td className="py-3.5 px-4 text-slate-400 font-mono">
                    {new Date(sched.effectiveFrom).toLocaleDateString()}
                  </td>
                  <td className="py-3.5 px-4 text-slate-300 max-w-xs truncate">
                    {sched.notes || 'Standard rate'}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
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
            type="number"
            value={editRate}
            onChange={(e) => setEditRate(parseFloat(e.target.value) || 0)}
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

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
            <Button variant="outline" size="sm" type="button" onClick={() => setEditModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit">
              Save Snapshot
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
            type="number"
            value={schedRate}
            onChange={(e) => setSchedRate(parseFloat(e.target.value) || 0)}
            required
          />

          <Input
            label="Schedule Notes"
            type="text"
            value={schedNotes}
            onChange={(e) => setSchedNotes(e.target.value)}
            placeholder="Term notes or revised room allocation tier"
          />

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
            <Button variant="outline" size="sm" type="button" onClick={() => setScheduleModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit">
              Create Schedule
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
