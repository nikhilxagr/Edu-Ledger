import React, { useState } from 'react';
import {
  Edit2,
  AlertTriangle,
} from 'lucide-react';
import { useDemoData } from '../../context/DemoDataContext';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { CurrencyDisplay } from '../../components/ui/CurrencyDisplay';
import { CategoryBudgets } from '../../types';
import { formatINR } from '../../utils/currency';

export const BudgetManagementPage: React.FC = () => {
  const { activePeriod, currentSummary, budgets, updateBudget } = useDemoData();

  const currentBudget = budgets[activePeriod] || {
    id: `bgt_${activePeriod}`,
    billingPeriod: activePeriod,
    totalBudget: 8000,
    categoryBudgets: {
      hostelAccommodation: 2600,
      hostelMess: 2800,
      restaurants: 700,
      street_food: 400,
      online_order: 600,
      groceries: 500,
      beverages: 200,
      other: 200,
    },
    notes: 'Default student budget target',
    createdAt: new Date().toISOString(),
  };

  const [modalOpen, setModalOpen] = useState(false);
  const [totalBudgetInput, setTotalBudgetInput] = useState<number>(currentBudget.totalBudget);
  const [catBudgets, setCatBudgets] = useState<CategoryBudgets>(currentBudget.categoryBudgets);
  const [notesInput, setNotesInput] = useState(currentBudget.notes || '');

  const isOverBudget = currentSummary.remainingBudget < 0;
  const utilization = currentSummary.budgetUtilizationPct;

  const handleOpenEdit = () => {
    setTotalBudgetInput(currentBudget.totalBudget);
    setCatBudgets(currentBudget.categoryBudgets);
    setNotesInput(currentBudget.notes || '');
    setModalOpen(true);
  };

  const handleSaveBudget = (e: React.FormEvent) => {
    e.preventDefault();
    updateBudget(activePeriod, totalBudgetInput, catBudgets, notesInput);
    setModalOpen(false);
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Monthly Budget & Threshold Management"
        description={`Set living expenditure ceilings and category allocations for ${activePeriod}`}
        actions={
          <Button
            variant="primary"
            size="sm"
            iconLeft={<Edit2 className="w-4 h-4" />}
            onClick={handleOpenEdit}
          >
            Adjust Budget Limits
          </Button>
        }
      />

      {/* Over-budget Warning State if Exceeded */}
      {isOverBudget && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-3 text-xs text-rose-300">
          <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div>
            <strong className="text-rose-200 block text-sm">Monthly Budget Ceilings Exceeded!</strong>
            <p className="text-rose-300/90 text-xs mt-0.5">
              Net expenditure ({formatINR(currentSummary.totalExpense)}) has exceeded your established budget limit of {formatINR(currentSummary.totalBudget)} by {formatINR(Math.abs(currentSummary.remainingBudget))}. Review outside spending categories.
            </p>
          </div>
        </div>
      )}

      {/* Main Budget Health Gauge Card */}
      <div className="p-6 sm:p-8 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-slate-800 gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 block mb-1">
              Monthly Utilization Overview
            </span>
            <h2 className="text-2xl font-extrabold text-slate-100">
              Budget Health &bull; {activePeriod}
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Target monthly ceiling: {formatINR(currentBudget.totalBudget)}
            </p>
          </div>

          <div className="text-right">
            <span className="text-xs text-slate-400 block">Remaining Balance</span>
            <CurrencyDisplay
              amount={currentSummary.remainingBudget}
              size="2xl"
              colored
            />
            <span className="text-xs text-slate-400 block mt-0.5">
              {utilization}% of budget utilized
            </span>
          </div>
        </div>

        {/* Progress Bar Gauge */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-slate-300">
            <span>Spent: {formatINR(currentSummary.totalExpense)}</span>
            <span>Total Limit: {formatINR(currentSummary.totalBudget)}</span>
          </div>
          <div className="w-full h-3 rounded-full bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                isOverBudget
                  ? 'bg-rose-500'
                  : utilization > 80
                  ? 'bg-amber-400'
                  : 'bg-indigo-500'
              }`}
              style={{ width: `${Math.min(utilization, 100)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Category Allocations Breakdown Table */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-100">
            Category Budget Breakdown & Variance
          </h3>
          <p className="text-xs text-slate-400">
            Comparison of allocated category ceilings versus actual expenditures
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4 font-semibold">Cost Center</th>
                <th className="py-3 px-4 font-semibold">Allocated Limit (INR)</th>
                <th className="py-3 px-4 font-semibold">Actual Spend (INR)</th>
                <th className="py-3 px-4 font-semibold">Variance</th>
                <th className="py-3 px-4 font-semibold text-right">Health Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {/* Row 1: Hostel Accommodation (₹2,600) */}
              <tr className="hover:bg-slate-800/30 transition">
                <td className="py-3 px-4 font-bold text-slate-200">Hostel Accommodation</td>
                <td className="py-3 px-4 font-mono font-bold text-slate-300">
                  {formatINR(catBudgets.hostelAccommodation || 2600)}
                </td>
                <td className="py-3 px-4 font-mono font-bold text-indigo-400">
                  {formatINR(currentSummary.hostelAccommodationFee)}
                </td>
                <td className="py-3 px-4 text-emerald-400 font-mono">₹0 (Matched)</td>
                <td className="py-3 px-4 text-right">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    On Target
                  </span>
                </td>
              </tr>

              {/* Row 2: Hostel Mess Dining */}
              <tr className="hover:bg-slate-800/30 transition">
                <td className="py-3 px-4 font-bold text-slate-200">Hostel Mess Dining</td>
                <td className="py-3 px-4 font-mono font-bold text-slate-300">
                  {formatINR(catBudgets.hostelMess || 2800)}
                </td>
                <td className="py-3 px-4 font-mono font-bold text-emerald-400">
                  {formatINR(currentSummary.totalMessExpense)}
                </td>
                <td className="py-3 px-4 font-mono text-slate-400">
                  {formatINR((catBudgets.hostelMess || 2800) - currentSummary.totalMessExpense)}
                </td>
                <td className="py-3 px-4 text-right">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    Controlled
                  </span>
                </td>
              </tr>

              {/* Row 3: Outside Living */}
              <tr className="hover:bg-slate-800/30 transition">
                <td className="py-3 px-4 font-bold text-slate-200">Outside Living & Food</td>
                <td className="py-3 px-4 font-mono font-bold text-slate-300">
                  {formatINR(currentBudget.totalBudget - (catBudgets.hostelAccommodation || 2600) - (catBudgets.hostelMess || 2800))}
                </td>
                <td className="py-3 px-4 font-mono font-bold text-amber-400">
                  {formatINR(currentSummary.totalOutsideExpense)}
                </td>
                <td className="py-3 px-4 font-mono text-slate-400">
                  {formatINR(
                    (currentBudget.totalBudget - (catBudgets.hostelAccommodation || 2600) - (catBudgets.hostelMess || 2800)) -
                      currentSummary.totalOutsideExpense
                  )}
                </td>
                <td className="py-3 px-4 text-right">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                    Active
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Adjust Budget Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Adjust Monthly Budget Limits"
        description="Set total monthly limit and fine-tune allocations across categories"
      >
        <form onSubmit={handleSaveBudget} className="space-y-4">
          <Input
            label="Total Monthly Budget (INR)"
            type="number"
            value={totalBudgetInput}
            onChange={(e) => setTotalBudgetInput(parseFloat(e.target.value) || 0)}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Hostel Room Allocation (INR)"
              type="number"
              value={catBudgets.hostelAccommodation || 2600}
              onChange={(e) =>
                setCatBudgets((prev) => ({
                  ...prev,
                  hostelAccommodation: parseFloat(e.target.value) || 0,
                }))
              }
              helperText="Baseline room fee is ₹2,600"
            />

            <Input
              label="Hostel Mess Budget (INR)"
              type="number"
              value={catBudgets.hostelMess || 2800}
              onChange={(e) =>
                setCatBudgets((prev) => ({
                  ...prev,
                  hostelMess: parseFloat(e.target.value) || 0,
                }))
              }
            />
          </div>

          <Input
            label="Budget Strategy Notes"
            type="text"
            value={notesInput}
            onChange={(e) => setNotesInput(e.target.value)}
            placeholder="e.g. Midterm exam month ceiling"
          />

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
            <Button variant="outline" size="sm" type="button" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit">
              Save Budget Limits
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
