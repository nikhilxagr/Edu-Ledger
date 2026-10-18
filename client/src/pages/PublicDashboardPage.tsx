import React, { useState, useEffect, useCallback } from 'react';
import {
  Wallet,
  Home,
  UtensilsCrossed,
  Receipt,
  PiggyBank,
  TrendingDown,
  TrendingUp,
  Calendar,
  FileSpreadsheet,
  FileText,
  AlertCircle,
  ShieldCheck,
  RefreshCw,
  Sparkles,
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
import { formatINR } from '../utils/currency';
import { apiClient } from '../services/apiClient';

interface PublicDashboardPayload {
  billingPeriod: string;
  isPublished: boolean;
  publishedAt?: string;
  message?: string;
  kpis?: {
    hostelAccommodationChargesPaise: number;
    messExpenditurePaise: number;
    outsideSpendingPaise: number;
    totalRecognizedExpenditurePaise: number;
    monthlyBudgetPaise: number;
    remainingBudgetPaise: number | null;
    budgetUtilizationPct: number;
    isOverBudget: boolean;
    averageDailySpending: {
      amountPaise: number;
      daysElapsed: number;
      daysInMonth: number;
      explanation: string;
    };
    highestSpendingDay: {
      date: string;
      amountPaise: number;
      breakdown: {
        hostelPaise: number;
        messPaise: number;
        outsidePaise: number;
      };
    } | null;
  };
  paymentLedger?: {
    totalChargedPaise: number;
    totalPaidPaise: number;
    totalOutstandingPaise: number;
    hostelStatus: string;
    messMode: 'fixed' | 'per_meal';
  };
  charts?: {
    dailyTrend: Array<{
      date: string;
      hostelPaise: number;
      messPaise: number;
      outsidePaise: number;
      totalPaise: number;
    }>;
    outsideCategoryBreakdown: Array<{
      category: string;
      name: string;
      amountPaise: number;
      percentage: number;
      count: number;
    }>;
    momComparison: {
      previousPeriod: string;
      hasPreviousData: boolean;
      currentTotalPaise: number;
      previousTotalPaise: number;
      absoluteChangePaise: number;
      percentageChange: number | null;
    };
  };
  insights?: string[];
}

export const PublicDashboardPage: React.FC = () => {
  const {
    activePeriod,
    currentSummary,
    dailySpendingTrend,
    categoryBreakdown,
    downloadCSV,
    downloadPDF,
  } = useDemoData();

  const [publicData, setPublicData] = useState<PublicDashboardPayload | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchPublicDashboard = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiClient.get<{ success: boolean; data: PublicDashboardPayload }>(
        '/public/dashboard',
        { params: { period: activePeriod } }
      );
      if (res.success && res.data) {
        setPublicData(res.data);
      }
    } catch {
      // Offline fallback: keep local demo context state
    } finally {
      setLoading(false);
    }
  }, [activePeriod]);

  useEffect(() => {
    fetchPublicDashboard();
  }, [fetchPublicDashboard]);

  // Determine publication status (backend takes precedence if available)
  const isPeriodPublished = publicData ? publicData.isPublished : currentSummary.isPublished;

  // If unpublished, display privacy guard
  if (!isPeriodPublished) {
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

  // Map values
  const kpis = publicData?.kpis;
  const totalExpense = kpis ? kpis.totalRecognizedExpenditurePaise / 100 : currentSummary.totalExpense;
  const hostelFee = kpis ? kpis.hostelAccommodationChargesPaise / 100 : currentSummary.hostelAccommodationFee;
  const messExpense = kpis ? kpis.messExpenditurePaise / 100 : currentSummary.totalMessExpense;
  const outsideExpense = kpis ? kpis.outsideSpendingPaise / 100 : currentSummary.totalOutsideExpense;
  const budget = kpis ? kpis.monthlyBudgetPaise / 100 : currentSummary.totalBudget;
  const remaining = kpis && kpis.remainingBudgetPaise !== null ? kpis.remainingBudgetPaise / 100 : currentSummary.remainingBudget;
  const utilization = kpis ? kpis.budgetUtilizationPct : currentSummary.budgetUtilizationPct;
  const isOverBudget = kpis ? kpis.isOverBudget : currentSummary.remainingBudget < 0;

  const averageDaily = kpis ? kpis.averageDailySpending.amountPaise / 100 : Math.round(totalExpense / 30);
  const averageDailySubtitle = kpis ? kpis.averageDailySpending.explanation : `Across active days in ${activePeriod}`;

  const highestDay = kpis?.highestSpendingDay;
  const highestDayAmount = highestDay ? highestDay.amountPaise / 100 : 0;
  const highestDaySubtitle = highestDay ? `${highestDay.date} peak spend` : 'No expenses recorded';

  // Format charts
  const dailyChartData = publicData?.charts
    ? publicData.charts.dailyTrend.map((d) => ({
        date: d.date,
        hostel: d.hostelPaise / 100,
        mess: d.messPaise / 100,
        outside: d.outsidePaise / 100,
        total: (d.hostelPaise + d.messPaise + d.outsidePaise) / 100,
      }))
    : dailySpendingTrend;

  const outsideBarChartData = publicData?.charts
    ? publicData.charts.outsideCategoryBreakdown.map((c) => ({
        category: c.category,
        label: c.name,
        amount: c.amountPaise / 100,
        percentage: c.percentage,
      }))
    : categoryBreakdown;

  const momData = publicData?.charts?.momComparison?.hasPreviousData
    ? [
        {
          metric: 'Total Net Spend',
          current: publicData.charts.momComparison.currentTotalPaise / 100,
          previous: publicData.charts.momComparison.previousTotalPaise / 100,
          diff: publicData.charts.momComparison.absoluteChangePaise / 100,
          diffPct: publicData.charts.momComparison.percentageChange || 0,
        },
      ]
    : [];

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
          <Button
            variant="outline"
            size="sm"
            iconLeft={<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />}
            onClick={fetchPublicDashboard}
          >
            Refresh
          </Button>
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

      {/* 9 Verified Financial KPI Cards */}
      <section aria-label="Monthly Expense Summary" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Key Financial Indicators (KPIs) &bull; {activePeriod}
          </h2>
          <span className="text-[11px] text-slate-500 font-mono">9 Verified Metrics</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-4">
          <StatCard
            title="1. Hostel Room Fee"
            amount={hostelFee}
            subtitle="₹2,600 Default Baseline Snapshot"
            icon={<Home className="w-4 h-4" />}
            iconBgColor="bg-indigo-500/10 text-indigo-400 border border-indigo-500/20"
            statusBadge={{
              text: publicData?.paymentLedger ? publicData.paymentLedger.hostelStatus : 'paid',
              variant: 'paid',
            }}
          />

          <StatCard
            title="2. Mess Dining Expenses"
            amount={messExpense}
            subtitle={
              publicData?.paymentLedger?.messMode === 'fixed'
                ? 'Fixed Plan (No per-meal dups)'
                : 'Per-Meal Dynamic Attendance'
            }
            icon={<UtensilsCrossed className="w-4 h-4" />}
            iconBgColor="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
            statusBadge={{
              text: publicData?.paymentLedger ? `${publicData.paymentLedger.messMode.toUpperCase()} PLAN` : 'FIXED PLAN',
              variant: 'fixed',
            }}
          />

          <StatCard
            title="3. Outside Spending"
            amount={outsideExpense}
            subtitle="Street food, dining out, groceries"
            icon={<Receipt className="w-4 h-4" />}
            iconBgColor="bg-amber-500/10 text-amber-400 border border-amber-500/20"
          />

          <StatCard
            title="4. Total Net Spend"
            amount={totalExpense}
            subtitle={`Net living spend for ${activePeriod}`}
            icon={<Wallet className="w-4 h-4" />}
            iconBgColor="bg-indigo-500/10 text-indigo-400 border border-indigo-500/20"
            highlight
          />

          <StatCard
            title="5. Monthly Budget Target"
            amount={budget}
            subtitle={`Monthly ceiling limit for ${activePeriod}`}
            icon={<PiggyBank className="w-4 h-4" />}
          />

          <StatCard
            title="6. Remaining Budget"
            amount={remaining}
            subtitle={remaining < 0 ? 'Budget exceeded' : 'Remaining capacity'}
            icon={<TrendingDown className="w-4 h-4" />}
            alert={isOverBudget}
          />

          <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400">7. Budget Utilization</span>
              <span className={`text-xs font-bold font-mono px-2 py-0.5 rounded ${isOverBudget ? 'bg-rose-500/20 text-rose-400' : 'bg-indigo-500/20 text-indigo-400'}`}>
                {utilization}%
              </span>
            </div>
            <div className="text-2xl font-extrabold text-slate-100 font-mono">
              {utilization}%
            </div>
            <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden border border-slate-800">
              <div
                className={`h-full rounded-full transition-all duration-500 ${isOverBudget ? 'bg-rose-500' : utilization >= 80 ? 'bg-amber-500' : 'bg-indigo-500'}`}
                style={{ width: `${Math.min(utilization, 100)}%` }}
              />
            </div>
            <span className="text-[11px] text-slate-500 block">
              {budget > 0 ? `${formatINR(totalExpense)} of ${formatINR(budget)} limit` : 'No budget set'}
            </span>
          </div>

          <StatCard
            title="8. Average Daily Spend"
            amount={averageDaily}
            subtitle={averageDailySubtitle}
            icon={<TrendingUp className="w-4 h-4" />}
          />

          <StatCard
            title="9. Highest Spending Day"
            amount={highestDayAmount}
            subtitle={highestDaySubtitle}
            icon={<Calendar className="w-4 h-4" />}
          />
        </div>
      </section>

      {/* Transparent Spending Observations */}
      {publicData && publicData.insights && publicData.insights.length > 0 && (
        <div className="p-5 rounded-2xl bg-indigo-950/30 border border-indigo-800/40 space-y-3">
          <div className="flex items-center gap-2 text-indigo-300">
            <Sparkles className="w-4 h-4 text-indigo-400" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-200">
              Audited Spending Observations &bull; {activePeriod}
            </h2>
          </div>
          <ul className="space-y-1.5 text-xs text-slate-300">
            {publicData.insights.map((insight, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="text-indigo-400 font-bold">&bull;</span>
                <span className="leading-relaxed">{insight}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-100">
                Daily Expenditure Run-Rate
              </h2>
              <p className="text-xs text-slate-400">
                Tracking day-by-day burn across room fees, dining hall meals, and living costs
              </p>
            </div>
            <span className="text-xs font-mono text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20">
              {activePeriod}
            </span>
          </div>

          <DailyExpenseTrendChart data={dailyChartData} />
        </div>

        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-100">
              Cost Center Distribution
            </h2>
            <p className="text-xs text-slate-400">
              Accommodation vs Mess vs Outside Spending
            </p>
          </div>

          <ExpenseDistributionDonutChart
            hostelFee={hostelFee}
            messExpense={messExpense}
            outsideExpense={outsideExpense}
          />
        </div>
      </div>

      {/* Outside Spending Category Breakdown & MoM Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-100">
                Outside Spending by Category
              </h2>
              <p className="text-xs text-slate-400">
                Itemized breakdown across food deliveries, street food, and personal groceries
              </p>
            </div>
            <span className="text-xs font-mono text-amber-400 font-bold">
              {formatINR(outsideExpense)}
            </span>
          </div>

          <CategoryBreakdownBarChart data={outsideBarChartData} />
        </div>

        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-100">
                Month-over-Month Trend
              </h2>
              <p className="text-xs text-slate-400">
                Comparison against the preceding billing cycle
              </p>
            </div>
            {publicData?.charts?.momComparison?.hasPreviousData && (
              <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded ${publicData.charts.momComparison.percentageChange && publicData.charts.momComparison.percentageChange > 0 ? 'bg-rose-500/20 text-rose-400' : 'bg-emerald-500/20 text-emerald-400'}`}>
                {publicData.charts.momComparison.percentageChange && publicData.charts.momComparison.percentageChange > 0 ? `+${publicData.charts.momComparison.percentageChange}%` : `${publicData.charts.momComparison.percentageChange}%`}
              </span>
            )}
          </div>

          {momData.length > 0 ? (
            <MonthOverMonthComparisonChart
              data={momData}
              currentPeriodName={activePeriod}
              previousPeriodName={publicData?.charts?.momComparison?.previousPeriod || 'Previous Cycle'}
            />
          ) : (
            <div className="h-48 flex flex-col items-center justify-center text-center p-4 rounded-xl bg-slate-950/40 border border-slate-800/60 text-slate-400 space-y-1">
              <span className="text-xs font-semibold text-slate-300">Previous Cycle Data Unavailable</span>
              <p className="text-[11px] text-slate-500 max-w-xs">
                No archived financial reports were found for the previous cycle. Comparison will appear once multiple periods are published.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Domain Separation & Audit Assurance Footer */}
      <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800/80 flex items-start gap-3 text-xs text-slate-400">
        <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <strong className="text-slate-200 block text-xs">Verified Institutional Financial Separation</strong>
          <p className="text-slate-400 text-[11px] leading-relaxed">
            All reports are governed by strict institutional integrity constraints: hostel accommodation charges (defaulting to <strong>₹2,600/month</strong>) are immutably segregated from dining hall accounts and external living expenditures. Double-counting is prohibited across billing models.
          </p>
        </div>
      </div>
    </div>
  );
};
