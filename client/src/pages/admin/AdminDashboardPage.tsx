import React, { useState, useEffect, useCallback } from 'react';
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
  TrendingUp,
  Calendar,
  Sparkles,
  AlertTriangle,
  RefreshCw,
  CheckCircle,
  AlertCircle,
  HelpCircle,
} from 'lucide-react';
import { useDemoData } from '../../context/DemoDataContext';
import { PageHeader } from '../../components/layout/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { MonthSelector } from '../../components/ui/MonthSelector';
import { DailyExpenseTrendChart } from '../../components/charts/DailyExpenseTrendChart';
import { ExpenseDistributionDonutChart } from '../../components/charts/ExpenseDistributionDonutChart';
import { CategoryBreakdownBarChart } from '../../components/charts/CategoryBreakdownBarChart';
import { MonthOverMonthComparisonChart } from '../../components/charts/MonthOverMonthComparisonChart';
import { formatINR } from '../../utils/currency';
import { apiClient } from '../../services/apiClient';

interface ApiAnalyticsData {
  billingPeriod: string;
  isPublished: boolean;
  publishedAt?: string;
  kpis: {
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
  paymentLedger: {
    totalChargedPaise: number;
    totalPaidPaise: number;
    totalOutstandingPaise: number;
    hostel: {
      chargedPaise: number;
      paidPaise: number;
      outstandingPaise: number;
      status: string;
      paidDate?: string;
      receiptReference?: string;
    };
    mess: {
      mode: 'fixed' | 'per_meal';
      chargedPaise: number;
      paidPaise: number;
      outstandingPaise: number;
      status?: string;
    };
    outside: {
      chargedPaise: number;
      paidPaise: number;
      outstandingPaise: number;
    };
  };
  charts: {
    dailyTrend: Array<{
      date: string;
      day: number;
      hostelPaise: number;
      messPaise: number;
      outsidePaise: number;
      totalPaise: number;
      cumulativePaise: number;
    }>;
    weeklySummary: Array<{
      weekNumber: number;
      label: string;
      startDate: string;
      endDate: string;
      totalPaise: number;
    }>;
    costCenterBreakdown: {
      hostelPaise: number;
      messPaise: number;
      outsidePaise: number;
    };
    outsideCategoryBreakdown: Array<{
      category: string;
      name: string;
      amountPaise: number;
      percentage: number;
      count: number;
    }>;
    categoryBudgetProgress: Array<{
      category: string;
      limitPaise: number;
      actualPaise: number;
      remainingPaise: number;
      utilizationPct: number;
      status: 'under_budget' | 'warning' | 'exceeded';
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
  insights: string[];
}

export const AdminDashboardPage: React.FC = () => {
  const {
    activePeriod,
    currentSummary,
    dailySpendingTrend,
    auditLogs,
    togglePublishReport,
  } = useDemoData();

  const [analytics, setAnalytics] = useState<ApiAnalyticsData | null>(null);
  const [loading, setLoading] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const fetchAnalytics = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiClient.get<{ success: boolean; data: ApiAnalyticsData }>(
        '/admin/analytics/dashboard',
        { params: { period: activePeriod } }
      );
      if (res.success && res.data) {
        setAnalytics(res.data);
      }
    } catch {
      // Graceful offline fallback: keep local demo context state
    } finally {
      setLoading(false);
    }
  }, [activePeriod]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const handleTogglePublish = async () => {
    const nextPublishedState = analytics ? !analytics.isPublished : !currentSummary.isPublished;
    setPublishing(true);
    setFeedback(null);

    try {
      await apiClient.post('/admin/analytics/publish', {
        billingPeriod: activePeriod,
        publish: nextPublishedState,
      });
      setFeedback({
        type: 'success',
        message: `Report for ${activePeriod} ${nextPublishedState ? 'published to public dashboard' : 'reverted to draft mode'}.`,
      });
      await fetchAnalytics();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err.message || 'Failed to toggle publication status on server.',
      });
    } finally {
      togglePublishReport(activePeriod, nextPublishedState);
      setPublishing(false);
    }
  };

  // KPI source mapping (backend data takes precedence, fallback to demo context)
  const isPublished = analytics ? analytics.isPublished : currentSummary.isPublished;
  const hostelFee = analytics ? analytics.kpis.hostelAccommodationChargesPaise / 100 : currentSummary.hostelAccommodationFee;
  const messExpense = analytics ? analytics.kpis.messExpenditurePaise / 100 : currentSummary.totalMessExpense;
  const outsideExpense = analytics ? analytics.kpis.outsideSpendingPaise / 100 : currentSummary.totalOutsideExpense;
  const totalExpense = analytics ? analytics.kpis.totalRecognizedExpenditurePaise / 100 : currentSummary.totalExpense;
  const budget = analytics ? analytics.kpis.monthlyBudgetPaise / 100 : currentSummary.totalBudget;
  const remaining = analytics && analytics.kpis.remainingBudgetPaise !== null ? analytics.kpis.remainingBudgetPaise / 100 : currentSummary.remainingBudget;
  const utilization = analytics ? analytics.kpis.budgetUtilizationPct : currentSummary.budgetUtilizationPct;
  const isOverBudget = analytics ? analytics.kpis.isOverBudget : currentSummary.remainingBudget < 0;

  const averageDaily = analytics ? analytics.kpis.averageDailySpending.amountPaise / 100 : Math.round(totalExpense / 30);
  const averageDailySubtitle = analytics ? analytics.kpis.averageDailySpending.explanation : `Across active days in ${activePeriod}`;

  const highestDay = analytics?.kpis.highestSpendingDay;
  const highestDayAmount = highestDay ? highestDay.amountPaise / 100 : 0;
  const highestDaySubtitle = highestDay ? `${highestDay.date} (Room ₹${highestDay.breakdown.hostelPaise / 100}, Mess ₹${highestDay.breakdown.messPaise / 100}, Out ₹${highestDay.breakdown.outsidePaise / 100})` : 'No recognized expenditures';

  // Chart data formatting
  const dailyChartData = analytics
    ? analytics.charts.dailyTrend.map((d) => ({
        date: d.date,
        hostel: d.hostelPaise / 100,
        mess: d.messPaise / 100,
        outside: d.outsidePaise / 100,
        total: d.totalPaise / 100,
      }))
    : dailySpendingTrend;

  const outsideBarChartData = analytics
    ? analytics.charts.outsideCategoryBreakdown.map((c) => ({
        category: c.category,
        label: c.name,
        amount: c.amountPaise / 100,
        percentage: c.percentage,
      }))
    : [];

  const momData = analytics && analytics.charts.momComparison.hasPreviousData
    ? [
        {
          metric: 'Total Net Expenditure',
          current: analytics.charts.momComparison.currentTotalPaise / 100,
          previous: analytics.charts.momComparison.previousTotalPaise / 100,
          diff: analytics.charts.momComparison.absoluteChangePaise / 100,
          diffPct: analytics.charts.momComparison.percentageChange || 0,
        },
      ]
    : [];

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <PageHeader
        title="Administrative Overview & Financial Analytics"
        description={`Authoritative ledger & analytics for ${activePeriod} &bull; Default Room Baseline ₹2,600 &bull; Currency: INR (₹)`}
        badge={
          <StatusBadge
            status={isPublished ? 'Published Report' : 'Draft Cycle'}
            variant={isPublished ? 'published' : 'draft'}
          />
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <MonthSelector />
            <Button
              variant="outline"
              size="sm"
              iconLeft={<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />}
              onClick={fetchAnalytics}
            >
              Refresh
            </Button>
            <Link to="/admin/expenses">
              <Button variant="primary" size="sm" iconLeft={<PlusCircle className="w-4 h-4" />}>
                Record Expense
              </Button>
            </Link>
            <Button
              variant={isPublished ? 'outline' : 'secondary'}
              size="sm"
              iconLeft={<FileCheck2 className="w-4 h-4 text-emerald-400" />}
              onClick={handleTogglePublish}
              disabled={publishing}
            >
              {publishing ? 'Processing...' : isPublished ? 'Unpublish' : 'Publish Report'}
            </Button>
          </div>
        }
      />

      {feedback && (
        <div
          className={`p-4 rounded-xl flex items-center gap-3 text-xs border ${
            feedback.type === 'success'
              ? 'bg-emerald-950/40 border-emerald-800/60 text-emerald-300'
              : 'bg-rose-950/40 border-rose-800/60 text-rose-300'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Over-budget Alert if Exceeded */}
      {isOverBudget && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-3 text-xs text-rose-300">
          <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div>
            <strong className="text-rose-200 block text-sm">Monthly Budget Ceilings Exceeded!</strong>
            <p className="text-rose-300/90 text-xs mt-0.5">
              Net expenditure ({formatINR(totalExpense)}) has exceeded the established budget ceiling of {formatINR(budget)} by {formatINR(Math.abs(remaining))}.
            </p>
          </div>
        </div>
      )}

      {/* 9 Core KPI Cards Grid */}
      <section aria-label="Financial KPI Cards" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Key Financial Indicators (KPIs) &bull; {activePeriod}
          </h2>
          <span className="text-[11px] text-slate-500 font-mono">9 Verified Metrics</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-4">
          {/* KPI 1: Hostel Accommodation Charges */}
          <StatCard
            title="1. Hostel Accommodation Charges"
            amount={hostelFee}
            subtitle="Default baseline ₹2,600/mo (Independent ledger)"
            icon={<Home className="w-4 h-4" />}
            statusBadge={{
              text: analytics ? analytics.paymentLedger.hostel.status : currentSummary.hostelFeeStatus,
              variant: analytics ? (analytics.paymentLedger.hostel.status as any) : currentSummary.hostelFeeStatus,
            }}
          />

          {/* KPI 2: Mess Expenditure */}
          <StatCard
            title="2. Mess Dining Charges"
            amount={messExpense}
            subtitle={
              analytics?.paymentLedger.mess.mode === 'fixed'
                ? 'Fixed Monthly Fee (No meal dups)'
                : 'Per-Meal Dynamic Attendance'
            }
            icon={<UtensilsCrossed className="w-4 h-4" />}
            iconBgColor="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
            statusBadge={{
              text: analytics ? `${analytics.paymentLedger.mess.mode.toUpperCase()} PLAN` : 'FIXED PLAN',
              variant: analytics ? (analytics.paymentLedger.mess.mode as any) : 'fixed',
            }}
          />

          {/* KPI 3: Outside Spending */}
          <StatCard
            title="3. Outside Spending"
            amount={outsideExpense}
            subtitle="Restaurants, street food, delivery & groceries"
            icon={<Receipt className="w-4 h-4" />}
            iconBgColor="bg-amber-500/10 text-amber-400 border border-amber-500/20"
          />

          {/* KPI 4: Total Recognized Expenditure */}
          <StatCard
            title="4. Total Recognized Expenditure"
            amount={totalExpense}
            subtitle="Accommodation + Mess + Outside Living"
            icon={<Wallet className="w-4 h-4" />}
            highlight
          />

          {/* KPI 5: Monthly Budget */}
          <StatCard
            title="5. Configured Monthly Budget"
            amount={budget}
            subtitle={`Target limit ceiling for ${activePeriod}`}
            icon={<PieChart className="w-4 h-4" />}
          />

          {/* KPI 6: Remaining Budget */}
          <StatCard
            title="6. Remaining Budget Buffer"
            amount={remaining}
            subtitle={remaining < 0 ? 'Budget exceeded' : 'Remaining spending capacity'}
            icon={<PieChart className="w-4 h-4" />}
            alert={isOverBudget}
          />

          {/* KPI 7: Budget Utilization */}
          <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400">7. Budget Utilization</span>
              <span className={`text-xs font-bold font-mono px-2 py-0.5 rounded ${isOverBudget ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' : 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/30'}`}>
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

          {/* KPI 8: Average Daily Spending */}
          <StatCard
            title="8. Average Daily Spend"
            amount={averageDaily}
            subtitle={averageDailySubtitle}
            icon={<TrendingUp className="w-4 h-4" />}
          />

          {/* KPI 9: Highest Spending Day */}
          <StatCard
            title="9. Highest Spending Day"
            amount={highestDayAmount}
            subtitle={highestDaySubtitle}
            icon={<Calendar className="w-4 h-4" />}
          />
        </div>
      </section>

      {/* Payment Tracking & Status Ledger */}
      {analytics && (
        <div className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-xl space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-100">
                Payment Tracking & Settlement Ledger
              </h2>
              <p className="text-[11px] text-slate-400">
                Payments settle liabilities without duplicating recognized expenditure
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-indigo-400 bg-indigo-500/10 px-2.5 py-1 rounded-lg border border-indigo-500/20">
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Zero Double-Counting Enforced</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
              <span className="text-slate-500 block text-[11px] mb-0.5">Total Charged</span>
              <span className="text-base font-bold text-slate-200 font-mono">
                {formatINR(analytics.paymentLedger.totalChargedPaise / 100)}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
              <span className="text-slate-500 block text-[11px] mb-0.5">Total Settled / Paid</span>
              <span className="text-base font-bold text-emerald-400 font-mono">
                {formatINR(analytics.paymentLedger.totalPaidPaise / 100)}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
              <span className="text-slate-500 block text-[11px] mb-0.5">Outstanding Balance</span>
              <span className={`text-base font-bold font-mono ${analytics.paymentLedger.totalOutstandingPaise > 0 ? 'text-amber-400' : 'text-slate-400'}`}>
                {formatINR(analytics.paymentLedger.totalOutstandingPaise / 100)}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
              <span className="text-slate-500 block text-[11px] mb-0.5">Recognized Net Expense</span>
              <span className="text-base font-bold text-indigo-400 font-mono">
                {formatINR(analytics.kpis.totalRecognizedExpenditurePaise / 100)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Deterministic Spending Observations */}
      {analytics && analytics.insights.length > 0 && (
        <div className="p-5 rounded-2xl bg-indigo-950/30 border border-indigo-800/40 space-y-3">
          <div className="flex items-center gap-2 text-indigo-300">
            <Sparkles className="w-4 h-4 text-indigo-400" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-200">
              Transparent Financial Observations &bull; {activePeriod}
            </h2>
          </div>
          <ul className="space-y-1.5 text-xs text-slate-300">
            {analytics.insights.map((insight, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="text-indigo-400 font-bold">&bull;</span>
                <span className="leading-relaxed">{insight}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Visualizations Grid: Trend & Cost Centers */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-100">
                Daily Expenditure Run-Rate
              </h2>
              <p className="text-xs text-slate-400">
                Daily cumulative burn including Day 1 room allotment fee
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
              Cost Center Allocation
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
                Outside Spending Breakdown by Category
              </h2>
              <p className="text-xs text-slate-400">
                Street food, online deliveries, groceries, chai & snacks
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
                Month-over-Month Comparison
              </h2>
              <p className="text-xs text-slate-400">
                Comparing {activePeriod} against previous billing cycle
              </p>
            </div>
            {analytics?.charts.momComparison.hasPreviousData && (
              <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded ${analytics.charts.momComparison.percentageChange && analytics.charts.momComparison.percentageChange > 0 ? 'bg-rose-500/20 text-rose-400' : 'bg-emerald-500/20 text-emerald-400'}`}>
                {analytics.charts.momComparison.percentageChange && analytics.charts.momComparison.percentageChange > 0 ? `+${analytics.charts.momComparison.percentageChange}%` : `${analytics.charts.momComparison.percentageChange}%`}
              </span>
            )}
          </div>

          {momData.length > 0 ? (
            <MonthOverMonthComparisonChart
              data={momData}
              currentPeriodName={activePeriod}
              previousPeriodName={analytics?.charts.momComparison.previousPeriod || 'Previous'}
            />
          ) : (
            <div className="h-48 flex flex-col items-center justify-center text-center p-4 rounded-xl bg-slate-950/40 border border-slate-800/60 text-slate-400 space-y-1">
              <span className="text-xs font-semibold text-slate-300">Previous Cycle Data Unavailable</span>
              <p className="text-[11px] text-slate-500 max-w-xs">
                No archived financial records were found for the preceding cycle ({analytics?.charts.momComparison.previousPeriod}). Comparison will populate automatically once records exist.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Category-Level Budget Progress (if configured) */}
      {analytics && analytics.charts.categoryBudgetProgress.length > 0 && (
        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-100">
                Category Spending vs Established Limits
              </h2>
              <p className="text-xs text-slate-400">
                Specific threshold variances configured under Budget Management
              </p>
            </div>
            <Link to="/admin/budgets" className="text-xs text-indigo-400 hover:underline">
              Adjust limits &rarr;
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {analytics.charts.categoryBudgetProgress.map((cp, idx) => (
              <div key={idx} className="p-4 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-200">{cp.category}</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${cp.status === 'exceeded' ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' : cp.status === 'warning' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'}`}>
                    {cp.status === 'exceeded' ? 'EXCEEDED' : cp.status === 'warning' ? 'HIGH' : 'ON TRACK'}
                  </span>
                </div>
                <div className="flex items-baseline justify-between text-slate-400 font-mono">
                  <span>Actual: <strong className="text-slate-100">{formatINR(cp.actualPaise / 100)}</strong></span>
                  <span>Limit: {formatINR(cp.limitPaise / 100)}</span>
                </div>
                <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden">
                  <div
                    className={`h-full ${cp.status === 'exceeded' ? 'bg-rose-500' : cp.status === 'warning' ? 'bg-amber-500' : 'bg-indigo-500'}`}
                    style={{ width: `${Math.min(cp.utilizationPct, 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick Action Hub & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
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
