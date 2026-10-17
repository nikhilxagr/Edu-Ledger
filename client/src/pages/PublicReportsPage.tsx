import React, { useState } from 'react';
import {
  FileText,
  FileSpreadsheet,
  ShieldCheck,
  Printer,
  Home,
  UtensilsCrossed,
  Receipt,
  PieChart,
} from 'lucide-react';
import { useDemoData } from '../context/DemoDataContext';
import { Button } from '../components/ui/Button';
import { CurrencyDisplay } from '../components/ui/CurrencyDisplay';
import { StatusBadge } from '../components/ui/StatusBadge';
import { EmptyState } from '../components/ui/EmptyState';
import { formatINR } from '../utils/currency';

export const PublicReportsPage: React.FC = () => {
  const {
    activePeriod,
    availablePeriods,
    periodConfigs,
    getPeriodSummary,
    downloadCSV,
    downloadPDF,
  } = useDemoData();

  const [selectedPeriod, setSelectedPeriod] = useState<string>(activePeriod);
  const summary = getPeriodSummary(selectedPeriod);
  const isPublished = periodConfigs[selectedPeriod]?.isPublished ?? false;

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-100 tracking-tight">
            Published Monthly Reports
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Verified monthly financial statements distinguishing accommodation fees from dining hall and outside spend
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            iconLeft={<FileSpreadsheet className="w-4 h-4 text-emerald-400" />}
            onClick={() => downloadCSV(selectedPeriod)}
            disabled={!isPublished}
          >
            Download CSV
          </Button>
          <Button
            variant="primary"
            size="sm"
            iconLeft={<FileText className="w-4 h-4" />}
            onClick={() => downloadPDF(selectedPeriod)}
            disabled={!isPublished}
          >
            Download PDF
          </Button>
        </div>
      </div>

      {/* Published Periods Grid Selector */}
      <div className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Select Reporting Cycle
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {availablePeriods.map((period) => {
            const pSummary = getPeriodSummary(period);
            const isSelected = selectedPeriod === period;
            const pPublished = periodConfigs[period]?.isPublished ?? false;

            return (
              <button
                key={period}
                onClick={() => setSelectedPeriod(period)}
                className={`p-4 rounded-2xl border text-left transition-all ${
                  isSelected
                    ? 'bg-indigo-950/40 border-indigo-500 shadow-md shadow-indigo-500/10'
                    : 'bg-slate-900/60 border-slate-800/80 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-bold text-slate-100">
                    Cycle: {period}
                  </span>
                  <StatusBadge
                    status={pPublished ? 'Published' : 'Draft'}
                    variant={pPublished ? 'published' : 'draft'}
                  />
                </div>
                <div className="flex items-baseline justify-between text-xs text-slate-400">
                  <span>Net Spend:</span>
                  <CurrencyDisplay amount={pSummary.totalExpense} size="sm" className="text-slate-200" />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Report Statement View */}
      {!isPublished ? (
        <EmptyState
          title={`Cycle ${selectedPeriod} is Currently in Draft`}
          description="This monthly statement has not yet been authorized or signed off for public viewing. Please choose an active published cycle such as October 2026 or September 2026."
        />
      ) : (
        <div className="p-6 sm:p-8 rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl space-y-6">
          {/* Report Statement Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-slate-800 gap-4">
            <div>
              <div className="flex items-center gap-2 text-indigo-400 text-xs font-bold uppercase tracking-wider mb-1">
                <ShieldCheck className="w-4 h-4" />
                <span>Audited Financial Statement</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-100">
                Monthly Spend Report &bull; {selectedPeriod}
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                National Institute of Engineering &bull; Kaveri Hostel Block B
              </p>
            </div>

            <div className="text-right">
              <span className="text-xs text-slate-400 block">Net Monthly Expenditure</span>
              <CurrencyDisplay amount={summary.totalExpense} size="xl" className="text-indigo-400" />
            </div>
          </div>

          {/* Distinct Cost Center Breakdown Table */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Institutional & Living Allocation
            </h3>

            <div className="divide-y divide-slate-800 rounded-xl border border-slate-800 overflow-hidden text-xs">
              {/* Row 1: Hostel Accommodation Fee */}
              <div className="p-4 bg-slate-900/60 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-400 flex items-center justify-center shrink-0">
                    <Home className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-slate-200 block text-sm">
                      Hostel Accommodation Fee
                    </span>
                    <span className="text-slate-400 text-[11px]">
                      Standard room allotment fee &bull; Historically snapshotted at ₹2,600 baseline
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <CurrencyDisplay amount={summary.hostelAccommodationFee} size="md" />
                  <span className="block text-[10px] text-emerald-400 font-medium uppercase mt-0.5">
                    {summary.hostelFeeStatus}
                  </span>
                </div>
              </div>

              {/* Row 2: Hostel Mess Dining Charges */}
              <div className="p-4 bg-slate-900/60 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0">
                    <UtensilsCrossed className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-slate-200 block text-sm">
                      Hostel Mess Dining Charges
                    </span>
                    <span className="text-slate-400 text-[11px]">
                      {summary.messBillingMode === 'fixed'
                        ? 'Fixed Monthly Dining Subscription (Zero per-meal duplication)'
                        : 'Per-Meal Dynamic Attendance (Breakfast, Lunch, Snacks, Dinner)'}
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <CurrencyDisplay amount={summary.totalMessExpense} size="md" />
                  <span className="block text-[10px] text-indigo-400 font-medium uppercase mt-0.5">
                    {summary.messBillingMode === 'fixed' ? 'Fixed Plan' : 'Per-Meal Total'}
                  </span>
                </div>
              </div>

              {/* Row 3: Outside Living Expenditures */}
              <div className="p-4 bg-slate-900/60 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center shrink-0">
                    <Receipt className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-slate-200 block text-sm">
                      Outside Living & Food Expenditures
                    </span>
                    <span className="text-slate-400 text-[11px]">
                      Itemized student spending: street food, food deliveries, groceries & stationery
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <CurrencyDisplay amount={summary.totalOutsideExpense} size="md" />
                  <span className="block text-[10px] text-amber-400 font-medium uppercase mt-0.5">
                    Categorized
                  </span>
                </div>
              </div>

              {/* Row 4: Monthly Budget Target & Balance */}
              <div className="p-4 bg-slate-950/80 flex items-center justify-between font-bold text-slate-200">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-400 flex items-center justify-center shrink-0">
                    <PieChart className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="block text-sm">Monthly Budget Target</span>
                    <span className="text-slate-400 text-[11px] font-normal">
                      Utilization: {summary.budgetUtilizationPct}% &bull; Balance: {formatINR(summary.remainingBudget)}
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <CurrencyDisplay amount={summary.totalBudget} size="md" className="text-blue-400" />
                  <span className="block text-[10px] text-slate-400 font-normal mt-0.5">
                    Monthly Limit
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Action CTAs */}
          <div className="pt-4 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
            <span className="text-slate-500">
              Verified by Super Admin Office &bull; Cryptographically auditable projection
            </span>
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                iconLeft={<FileSpreadsheet className="w-4 h-4 text-emerald-400" />}
                onClick={() => downloadCSV(selectedPeriod)}
              >
                Save CSV File
              </Button>
              <Button
                variant="secondary"
                size="sm"
                iconLeft={<Printer className="w-4 h-4" />}
                onClick={() => downloadPDF(selectedPeriod)}
              >
                Print / Save PDF
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
