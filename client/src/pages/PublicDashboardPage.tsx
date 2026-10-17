import React from 'react';
import { Link } from 'react-router-dom';
import {
  Wallet,
  Home,
  UtensilsCrossed,
  Receipt,
  PiggyBank,
  TrendingDown,
  FileSpreadsheet,
  FileText,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import { useDemoData } from '../context/DemoDataContext';
import { StatCard } from '../components/ui/StatCard';
import { MonthSelector } from '../components/ui/MonthSelector';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { EmptyState } from '../components/ui/EmptyState';
import { DailyExpenseTrendChart } from '../components/charts/DailyExpenseTrendChart';
import { ExpenseDistributionDonutChart } from '../components/charts/ExpenseDistributionDonutChart';
import { CategoryBreakdownBarChart } from '../components/charts/CategoryBreakdownBarChart';
import { MonthOverMonthComparisonChart } from '../components/charts/MonthOverMonthComparisonChart';

export const PublicDashboardPage: React.FC = () => {
  const {
    activePeriod,
    currentSummary,
    dailySpendingTrend,
    categoryBreakdown,
    momComparison,
    downloadCSV,
    downloadPDF,
  } = useDemoData();

  // If the period is not published, public visitors see an empty/unpublished guard
  if (!currentSummary.isPublished) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-100 tracking-tight">
              Public Spending Dashboard
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Verified institutional expense auditing for student living
            </p>
          </div>
          <MonthSelector />
        </div>

        <EmptyState
          icon={<AlertCircle className="w-8 h-8 text-amber-400" />}
          title={`Billing Period ${activePeriod} is Unpublished`}
          description="This monthly cycle is currently in draft mode by the administration and has not yet been approved for public disclosure. Please select a published month (such as October 2026 or September 2026)."
        />
      </div>
    );
  }

  const isOverBudget = currentSummary.remainingBudget < 0;

  return (
    <div className="space-y-8">
      {/* Page Header with Global Month Selector & Quick Export CTAs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-100 tracking-tight">
              Public Spending Dashboard
            </h1>
            <StatusBadge status="Published Report" variant="published" />
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Aggregated institutional living metrics &bull; Baseline Room Fee ₹2,600/mo &bull; Currency: INR (₹)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <MonthSelector />

          {/* Export Action Controls */}
          <Button
            variant="outline"
            size="sm"
            iconLeft={<FileSpreadsheet className="w-4 h-4 text-emerald-400" />}
            onClick={() => downloadCSV(activePeriod)}
            title="Download CSV report"
          >
            Export CSV
          </Button>
          <Button
            variant="secondary"
            size="sm"
            iconLeft={<FileText className="w-4 h-4 text-indigo-400" />}
            onClick={() => downloadPDF(activePeriod)}
            title="Download or print verified PDF report"
          >
            Download PDF
          </Button>
        </div>
      </div>

      {/* 6 Key Financial Stat Cards */}
      <section aria-label="Monthly Expense Summary" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {/* Card 1: Total Expenditure */}
        <StatCard
          title="Total Spend"
          amount={currentSummary.totalExpense}
          subtitle={`Net living spend for ${activePeriod}`}
          icon={<Wallet className="w-4 h-4" />}
          iconBgColor="bg-indigo-500/10 text-indigo-400 border border-indigo-500/20"
          highlight
        />

        {/* Card 2: Hostel Accommodation Fee (Strictly separated at ₹2,600) */}
        <StatCard
          title="Hostel Room Fee"
          amount={currentSummary.hostelAccommodationFee}
          subtitle="₹2,600 Default Baseline Snapshot"
          icon={<Home className="w-4 h-4" />}
          iconBgColor="bg-indigo-500/10 text-indigo-400 border border-indigo-500/20"
          statusBadge={{
            text: currentSummary.hostelFeeStatus,
            variant: currentSummary.hostelFeeStatus,
          }}
        />

        {/* Card 3: Mess Dining Charges */}
        <StatCard
          title="Mess Expenses"
          amount={currentSummary.totalMessExpense}
          subtitle={
            currentSummary.messBillingMode === 'fixed'
              ? 'Fixed Monthly Plan (₹3,200)'
              : 'Per-Meal Dynamic Billing'
          }
          icon={<UtensilsCrossed className="w-4 h-4" />}
          iconBgColor="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
          statusBadge={{
            text: currentSummary.messBillingMode === 'fixed' ? 'Fixed Plan' : 'Per-Meal',
            variant: currentSummary.messBillingMode,
          }}
        />

        {/* Card 4: Outside Living Spending */}
        <StatCard
          title="Outside Spend"
          amount={currentSummary.totalOutsideExpense}
          subtitle="Food, groceries, snacks & travel"
          icon={<Receipt className="w-4 h-4" />}
          iconBgColor="bg-amber-500/10 text-amber-400 border border-amber-500/20"
        />

        {/* Card 5: Monthly Budget */}
        <StatCard
          title="Monthly Budget"
          amount={currentSummary.totalBudget}
          subtitle={`${currentSummary.budgetUtilizationPct}% budget utilized`}
          icon={<PiggyBank className="w-4 h-4" />}
          iconBgColor="bg-blue-500/10 text-blue-400 border border-blue-500/20"
        />

        {/* Card 6: Remaining Balance / Over-Budget */}
        <StatCard
          title="Remaining Budget"
          amount={currentSummary.remainingBudget}
          subtitle={isOverBudget ? 'Exceeded monthly allocation' : 'Available spending buffer'}
          icon={<TrendingDown className="w-4 h-4" />}
          iconBgColor={isOverBudget ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'}
          alert={isOverBudget}
        />
      </section>

      {/* Row 1 Charts: Trend vs Cost Center Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Daily Spending Run-Rate */}
        <div className="lg:col-span-2 p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-100">
                Daily Spending Velocity
              </h2>
              <p className="text-xs text-slate-400">
                Cumulative daily burn including hostel snapshot on Day 1 and outside transactions
              </p>
            </div>
            <span className="text-xs font-mono text-indigo-400 bg-indigo-500/10 px-2.5 py-1 rounded-lg border border-indigo-500/20">
              {activePeriod}
            </span>
          </div>

          <DailyExpenseTrendChart data={dailySpendingTrend} />
        </div>

        {/* Cost Center Split: Hostel vs Mess vs Outside */}
        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-100">
              Cost Center Allocation
            </h2>
            <p className="text-xs text-slate-400">
              Accommodation vs Dining vs Outside Living Spend
            </p>
          </div>

          <ExpenseDistributionDonutChart
            hostelFee={currentSummary.hostelAccommodationFee}
            messExpense={currentSummary.totalMessExpense}
            outsideExpense={currentSummary.totalOutsideExpense}
          />
        </div>
      </div>

      {/* Row 2 Charts: Outside Category Breakdown vs MoM Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Category-wise Outside Spending Bar Chart */}
        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-100">
                Outside Spending Breakdown
              </h2>
              <p className="text-xs text-slate-400">
                Ranked by expenditure across student living categories
              </p>
            </div>
            <span className="text-xs text-slate-400 font-mono">
              Total: ₹{currentSummary.totalOutsideExpense}
            </span>
          </div>

          <CategoryBreakdownBarChart data={categoryBreakdown} />
        </div>

        {/* Month-over-Month Comparison */}
        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-100">
              Month-over-Month Variance
            </h2>
            <p className="text-xs text-slate-400">
              Comparative review against September 2026 baseline
            </p>
          </div>

          <MonthOverMonthComparisonChart
            data={momComparison}
            currentPeriodName={activePeriod}
            previousPeriodName="2026-09"
          />
        </div>
      </div>

      {/* Audit Footnote */}
      <div className="p-4 rounded-xl bg-slate-900/40 border border-slate-800/60 flex items-center justify-between text-xs text-slate-400">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>
            Published by Student Financial Services &bull; Report ID: <code>PUB-{activePeriod}-VERIFIED</code>
          </span>
        </div>
        <Link to="/reports" className="text-indigo-400 hover:underline">
          View full itemized report archive &rarr;
        </Link>
      </div>
    </div>
  );
};
