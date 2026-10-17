import React, { useState } from 'react';
import {
  ShieldAlert,
  PlusCircle,
  CheckCircle2,
  XCircle,
  Trash2,
  Edit3,
} from 'lucide-react';
import { useDemoData } from '../../context/DemoDataContext';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { CurrencyDisplay } from '../../components/ui/CurrencyDisplay';
import { MealType, MessBillingMode, HostelPaymentStatus } from '../../types';
import { formatINR } from '../../utils/currency';

export const MessManagementPage: React.FC = () => {
  const {
    activePeriod,
    currentSummary,
    periodConfigs,
    activeMealRecords,
    setMessMode,
    updateFixedMessFee,
    addMealRecord,
    deleteMealRecord,
    appSettings,
  } = useDemoData();

  const currentConfig = periodConfigs[activePeriod];
  const isFixedMode = currentConfig?.messBillingMode === 'fixed';
  const fixedAmount = currentConfig?.fixedMessFee?.amount || 3200;

  // Meal Modal state
  const [mealModalOpen, setMealModalOpen] = useState(false);
  const [mealDate, setMealDate] = useState(`${activePeriod}-16`);
  const [mealType, setMealType] = useState<MealType>('lunch');
  const [mealRate, setMealRate] = useState(appSettings.defaultMealRates.lunch);
  const [mealAttended, setMealAttended] = useState(true);
  const [mealNotes, setMealNotes] = useState('');

  // Fixed Fee Modal state
  const [fixedModalOpen, setFixedModalOpen] = useState(false);
  const [fixedFeeInput, setFixedFeeInput] = useState(fixedAmount);
  const [fixedStatus, setFixedStatus] = useState<HostelPaymentStatus>(
    currentConfig?.fixedMessFee?.paymentStatus || 'paid'
  );
  const [fixedRemarks, setFixedRemarks] = useState(
    currentConfig?.fixedMessFee?.remarks || 'Monthly fixed dining subscription'
  );

  const handleModeSwitch = (newMode: MessBillingMode) => {
    setMessMode(activePeriod, newMode);
  };

  const handleAddMeal = (e: React.FormEvent) => {
    e.preventDefault();
    addMealRecord({
      billingPeriod: activePeriod,
      date: mealDate,
      mealType,
      rate: mealRate,
      attended: mealAttended,
      notes: mealNotes,
    });
    setMealModalOpen(false);
    setMealNotes('');
  };

  const handleSaveFixedFee = (e: React.FormEvent) => {
    e.preventDefault();
    updateFixedMessFee(activePeriod, fixedFeeInput, fixedStatus, fixedRemarks);
    setFixedModalOpen(false);
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Hostel Mess & Dining Management"
        description="Configure dining billing modes with strict anti-duplication safeguards"
        badge={
          <StatusBadge
            status={isFixedMode ? 'Fixed Monthly Mess' : 'Per-Meal Dynamic'}
            variant={isFixedMode ? 'fixed' : 'per_meal'}
          />
        }
        actions={
          <div className="flex items-center gap-2">
            {isFixedMode ? (
              <Button
                variant="primary"
                size="sm"
                iconLeft={<Edit3 className="w-4 h-4" />}
                onClick={() => setFixedModalOpen(true)}
              >
                Configure Fixed Fee
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                iconLeft={<PlusCircle className="w-4 h-4" />}
                onClick={() => setMealModalOpen(true)}
              >
                Log Meal Consumption
              </Button>
            )}
          </div>
        }
      />

      {/* Deduplication Anti-Double-Billing Warning Banner */}
      <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-start gap-3 text-xs text-amber-300">
        <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <strong className="text-amber-200 block">Anti-Duplication Billing Rule:</strong>
          <p className="text-amber-300/90 text-[11px] leading-relaxed">
            The hostel dining engine supports two mutually exclusive modes. When a <strong className="text-amber-100">Fixed Monthly Mess Fee</strong> is recorded, individual meal attendance records do not add duplicate food charges. When <strong className="text-amber-100">Per-Meal Billing</strong> is enabled, total dining cost is dynamically aggregated from verified meal attendances.
          </p>
        </div>
      </div>

      {/* Mode Toggle Switcher Card */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-100">
              Active Billing Mode for {activePeriod}
            </h2>
            <p className="text-xs text-slate-400">
              Switching modes recalculates the period's total mess expense immediately
            </p>
          </div>

          <div className="inline-flex p-1 bg-slate-950 border border-slate-800 rounded-xl">
            <button
              onClick={() => handleModeSwitch('fixed')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
                isFixedMode
                  ? 'bg-purple-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Fixed Monthly Fee Mode
            </button>
            <button
              onClick={() => handleModeSwitch('per_meal')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
                !isFixedMode
                  ? 'bg-cyan-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Per-Meal Dynamic Mode
            </button>
          </div>
        </div>

        {/* Current Mode Status Display */}
        {isFixedMode ? (
          <div className="p-4 rounded-xl bg-purple-950/20 border border-purple-800/30 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-bold text-purple-300 block">
                Fixed Subscription Plan Active: {formatINR(fixedAmount)}
              </span>
              <p className="text-[11px] text-slate-400">
                Any meal attendance logs for {activePeriod} are recorded as attendance checks only and contribute ₹0.00 to expenses.
              </p>
            </div>
            <CurrencyDisplay amount={fixedAmount} size="xl" className="text-purple-400" />
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-cyan-950/20 border border-cyan-800/30 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-bold text-cyan-300 block">
                Per-Meal Attendance Tracking Active
              </span>
              <p className="text-[11px] text-slate-400">
                Total dining expenses = Sum of attended meals (Breakfast ₹{appSettings.defaultMealRates.breakfast}, Lunch ₹{appSettings.defaultMealRates.lunch}, Snacks ₹{appSettings.defaultMealRates.snacks}, Dinner ₹{appSettings.defaultMealRates.dinner})
              </p>
            </div>
            <CurrencyDisplay amount={currentSummary.totalMessExpense} size="xl" className="text-cyan-400" />
          </div>
        )}
      </div>

      {/* Itemized Meal Attendance & Consumption Log */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-100">
              Meal Logs & Consumption Registry
            </h2>
            <p className="text-xs text-slate-400">
              {isFixedMode
                ? 'Showing attendance verification (charges absorbed in fixed monthly fee)'
                : 'Itemized dynamic dining charges'}
            </p>
          </div>
          <span className="text-xs font-mono text-slate-400">
            {activeMealRecords.length} records in {activePeriod}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4 font-semibold">Date</th>
                <th className="py-3 px-4 font-semibold">Meal Type</th>
                <th className="py-3 px-4 font-semibold">Unit Rate (INR)</th>
                <th className="py-3 px-4 font-semibold">Attendance</th>
                <th className="py-3 px-4 font-semibold">Billed Cost (INR)</th>
                <th className="py-3 px-4 font-semibold">Notes</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {activeMealRecords.map((m) => (
                <tr key={m.id} className="hover:bg-slate-800/30 transition">
                  <td className="py-3 px-4 font-mono font-medium text-slate-300">
                    {m.date}
                  </td>
                  <td className="py-3 px-4 font-bold text-slate-200 capitalize">
                    {m.mealType}
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-400">
                    {formatINR(m.rate)}
                  </td>
                  <td className="py-3 px-4">
                    {m.attended ? (
                      <span className="inline-flex items-center gap-1 text-emerald-400 text-[11px]">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Consumed
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-slate-500 text-[11px]">
                        <XCircle className="w-3.5 h-3.5" /> Missed
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 font-mono font-bold text-slate-100">
                    {isFixedMode ? (
                      <span className="text-slate-500 line-through">
                        {formatINR(m.cost)}
                        <span className="text-[10px] ml-1 no-underline font-normal text-purple-400">
                          (Fixed)
                        </span>
                      </span>
                    ) : (
                      formatINR(m.cost)
                    )}
                  </td>
                  <td className="py-3 px-4 text-slate-400 max-w-xs truncate">
                    {m.notes || '—'}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={() => deleteMealRecord(m.id)}
                      className="p-1 rounded text-slate-500 hover:text-rose-400 transition"
                      title="Delete log"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Log Meal Modal */}
      <Modal
        isOpen={mealModalOpen}
        onClose={() => setMealModalOpen(false)}
        title="Log Dining Hall Meal"
        description="Record meal consumption for per-meal dynamic accounting"
      >
        <form onSubmit={handleAddMeal} className="space-y-4">
          <Input
            label="Date (YYYY-MM-DD)"
            type="date"
            value={mealDate}
            onChange={(e) => setMealDate(e.target.value)}
            required
          />

          <Select
            label="Meal Type"
            value={mealType}
            onChange={(e) => {
              const type = e.target.value as MealType;
              setMealType(type);
              setMealRate(appSettings.defaultMealRates[type]);
            }}
            options={[
              { value: 'breakfast', label: `Breakfast (₹${appSettings.defaultMealRates.breakfast})` },
              { value: 'lunch', label: `Lunch (₹${appSettings.defaultMealRates.lunch})` },
              { value: 'snacks', label: `Evening Snacks (₹${appSettings.defaultMealRates.snacks})` },
              { value: 'dinner', label: `Dinner (₹${appSettings.defaultMealRates.dinner})` },
            ]}
          />

          <Input
            label="Meal Unit Rate (INR)"
            type="number"
            value={mealRate}
            onChange={(e) => setMealRate(parseFloat(e.target.value) || 0)}
            required
          />

          <div className="flex items-center gap-2 pt-1">
            <input
              id="attended-checkbox"
              type="checkbox"
              checked={mealAttended}
              onChange={(e) => setMealAttended(e.target.checked)}
              className="w-4 h-4 rounded bg-slate-900 border-slate-700 text-indigo-600 focus:ring-indigo-500"
            />
            <label htmlFor="attended-checkbox" className="text-xs text-slate-300 font-medium">
              Attended / Consumed Meal (Calculates into expense)
            </label>
          </div>

          <Input
            label="Notes / Special Menu"
            type="text"
            value={mealNotes}
            onChange={(e) => setMealNotes(e.target.value)}
            placeholder="e.g. Special Sunday festive lunch"
          />

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
            <Button variant="outline" size="sm" type="button" onClick={() => setMealModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit">
              Save Meal Record
            </Button>
          </div>
        </form>
      </Modal>

      {/* Configure Fixed Mess Fee Modal */}
      <Modal
        isOpen={fixedModalOpen}
        onClose={() => setFixedModalOpen(false)}
        title="Configure Fixed Mess Monthly Fee"
        description="Set recurring fixed fee for all monthly dining consumption"
      >
        <form onSubmit={handleSaveFixedFee} className="space-y-4">
          <Input
            label="Fixed Mess Fee Amount (INR)"
            type="number"
            value={fixedFeeInput}
            onChange={(e) => setFixedFeeInput(parseFloat(e.target.value) || 0)}
            required
          />

          <Select
            label="Payment Status"
            value={fixedStatus}
            onChange={(e) => setFixedStatus(e.target.value as HostelPaymentStatus)}
            options={[
              { value: 'paid', label: 'Paid' },
              { value: 'pending', label: 'Pending Payment' },
              { value: 'waived', label: 'Waived' },
            ]}
          />

          <Input
            label="Remarks"
            type="text"
            value={fixedRemarks}
            onChange={(e) => setFixedRemarks(e.target.value)}
            placeholder="Full month dining subscription"
          />

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
            <Button variant="outline" size="sm" type="button" onClick={() => setFixedModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit">
              Save Fixed Fee
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
