import React from 'react';
import { Link } from 'react-router-dom';
import {
  Wallet,
  Home,
  UtensilsCrossed,
  Receipt,
  PieChart,
  PlusCircle,
  FileCheck2,
  History,
  ArrowRight,
} from 'lucide-react';
import { useDemoData } from '../../context/DemoDataContext';
import { PageHeader } from '../../components/layout/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { DailyExpenseTrendChart } from '../../components/charts/DailyExpenseTrendChart';
import { ExpenseDistributionDonutChart } from '../../components/charts/ExpenseDistributionDonutChart';
import { formatINR } from '../../utils/currency';

export const AdminDashboardPage: React.FC = () => {
  const {
    activePeriod,
    currentSummary,
    dailySpendingTrend,
    auditLogs,
    togglePublishReport,
  } = useDemoData();

  const isOverBudget = currentSummary.remainingBudget < 0;

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <PageHeader
        title="Administrative Overview"
        description={`Current active cycle: ${activePeriod} &bull; Manage student accommodation, mess dining, outside living, and report publication`}
        badge={
          <StatusBadge
            status={currentSummary.isPublished ? 'Published' : 'Draft'}
            variant={currentSummary.isPublished ? 'published' : 'draft'}
          />
        }
        actions={
          <div className="flex items-center gap-2">
            <Link to="/admin/expenses">
              <Button variant="primary" size="sm" iconLeft={<PlusCircle className="w-4 h-4" />}>
                Record Expense
              </Button>
            </Link>
            <Button
              variant={currentSummary.isPublished ? 'outline' : 'secondary'}
              size="sm"
              iconLeft={<FileCheck2 className="w-4 h-4 text-emerald-400" />}
              onClick={() => togglePublishReport(activePeriod, !currentSummary.isPublished)}
            >
              {currentSummary.isPublished ? 'Unpublish' : 'Publish Report'}
            </Button>
          </div>
        }
      />

      {/* 5 Core Metric Cards */}
      <section aria-label="Administrative Metric Summary" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <StatCard
          title="Total Net Spend"
          amount={currentSummary.totalExpense}
          subtitle={`Across all cost centers for ${activePeriod}`}
          icon={<Wallet className="w-4 h-4" />}
          highlight
        />

        <StatCard
          title="Hostel Room Charge"
          amount={currentSummary.hostelAccommodationFee}
          subtitle="Baseline fee ₹2,600 / mo"
          icon={<Home className="w-4 h-4" />}
          statusBadge={{
            text: currentSummary.hostelFeeStatus,
            variant: currentSummary.hostelFeeStatus,
          }}
        />

        <StatCard
          title="Mess Dining Total"
          amount={currentSummary.totalMessExpense}
          subtitle={
            currentSummary.messBillingMode === 'fixed'
              ? 'Fixed Plan (No per-meal dups)'
              : 'Per-Meal Dynamic Attendance'
          }
          icon={<UtensilsCrossed className="w-4 h-4" />}
          iconBgColor="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
          statusBadge={{
            text: currentSummary.messBillingMode === 'fixed' ? 'Fixed Plan' : 'Per-Meal',
            variant: currentSummary.messBillingMode,
          }}
        />

        <StatCard
          title="Outside Spend"
          amount={currentSummary.totalOutsideExpense}
          subtitle="Food, groceries, tea & snacks"
          icon={<Receipt className="w-4 h-4" />}
          iconBgColor="bg-amber-500/10 text-amber-400 border border-amber-500/20"
        />

        <StatCard
          title="Budget Utilization"
          amount={currentSummary.remainingBudget}
          subtitle={`Limit: ${formatINR(currentSummary.totalBudget)} (${currentSummary.budgetUtilizationPct}%)`}
          icon={<PieChart className="w-4 h-4" />}
          alert={isOverBudget}
        />
      </section>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-100">
                Daily Expenditure Run-Rate
              </h2>
              <p className="text-xs text-slate-400">
                Daily cumulative burn including Day 1 hostel fee snapshot
              </p>
            </div>
            <span className="text-xs font-mono text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20">
              {activePeriod}
            </span>
          </div>

          <DailyExpenseTrendChart data={dailySpendingTrend} />
        </div>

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

      {/* Quick Action Hub & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Quick Module Navigation Hub */}
        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
          <h2 className="text-base font-bold text-slate-100">
            Administrative Modules
          </h2>
          <div className="space-y-2">
            <Link
              to="/admin/hostel-fees"
              className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 hover:border-indigo-500/40 flex items-center justify-between transition group"
            >
              <div className="flex items-center gap-3">
                <Home className="w-4 h-4 text-indigo-400" />
                <div>
                  <span className="text-xs font-bold text-slate-200 block group-hover:text-indigo-300">
                    Hostel Accommodation Fees
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Verify ₹2,600 baseline and payment records
                  </span>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-600 group-hover:text-indigo-400 transition" />
            </Link>

            <Link
              to="/admin/mess"
              className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 hover:border-emerald-500/40 flex items-center justify-between transition group"
            >
              <div className="flex items-center gap-3">
                <UtensilsCrossed className="w-4 h-4 text-emerald-400" />
                <div>
                  <span className="text-xs font-bold text-slate-200 block group-hover:text-emerald-300">
                    Hostel Mess & Dining
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Toggle mode (Fixed vs Per-Meal) and log meals
                  </span>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-600 group-hover:text-emerald-400 transition" />
            </Link>

            <Link
              to="/admin/expenses"
              className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 hover:border-amber-500/40 flex items-center justify-between transition group"
            >
              <div className="flex items-center gap-3">
                <Receipt className="w-4 h-4 text-amber-400" />
                <div>
                  <span className="text-xs font-bold text-slate-200 block group-hover:text-amber-300">
                    Outside Spending Tracker
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Add street food, delivery, grocery transactions
                  </span>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-600 group-hover:text-amber-400 transition" />
            </Link>

            <Link
              to="/admin/budgets"
              className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 hover:border-blue-500/40 flex items-center justify-between transition group"
            >
              <div className="flex items-center gap-3">
                <PieChart className="w-4 h-4 text-blue-400" />
                <div>
                  <span className="text-xs font-bold text-slate-200 block group-hover:text-blue-300">
                    Monthly Budget Limits
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Set thresholds & category allocations
                  </span>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-600 group-hover:text-blue-400 transition" />
            </Link>
          </div>
        </div>

        {/* Recent Audit Activity */}
        <div className="lg:col-span-2 p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-100">
                Recent Audit Trail Activity
              </h2>
              <p className="text-xs text-slate-400">
                Verified administrative mutations and security events
              </p>
            </div>
            <Link to="/admin/audit-logs" className="text-xs text-indigo-400 hover:underline">
              View all &rarr;
            </Link>
          </div>

          <div className="space-y-3">
            {auditLogs.slice(0, 4).map((log) => (
              <div
                key={log.id}
                className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 flex items-start justify-between gap-3 text-xs"
              >
                <div className="flex items-start gap-2.5">
                  <div className="w-6 h-6 rounded-lg bg-indigo-500/10 text-indigo-400 flex items-center justify-center shrink-0 mt-0.5">
                    <History className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="font-bold text-slate-200">{log.action}</span>
                      <span className="text-[10px] text-slate-500 font-mono">[{log.entityType}]</span>
                    </div>
                    <p className="text-slate-400 text-[11px] leading-relaxed">
                      {log.details}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-[10px] text-slate-500 font-mono block">
                    {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <span className="text-[10px] text-indigo-400">{log.performedByName}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
