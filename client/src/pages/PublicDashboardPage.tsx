import React, { useState, useEffect, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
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
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import { useDemoData } from '../context/DemoDataContext';
import { useAuth } from '../context/AuthContext';
import { StatCard } from '../components/ui/StatCard';
import { MonthSelector } from '../components/ui/MonthSelector';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { DailyExpenseTrendChart } from '../components/charts/DailyExpenseTrendChart';
import { ExpenseDistributionDonutChart } from '../components/charts/ExpenseDistributionDonutChart';
import { CategoryBreakdownBarChart } from '../components/charts/CategoryBreakdownBarChart';
import { MonthOverMonthComparisonChart } from '../components/charts/MonthOverMonthComparisonChart';
import { formatINR } from '../utils/currency';
import { apiClient } from '../services/apiClient';
import { getCurrentMonthIST } from '../utils/plates';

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
  mealBreakdown?: {
    breakfastPaise: number;
    breakfastCount: number;
    dinnerPaise: number;
    dinnerCount: number;
    byDate?: Record<
      string,
      {
        breakfastPaise: number;
        dinnerPaise: number;
        totalPaise: number;
        mealCount: number;
      }
    >;
  };
  insights?: string[];
}

export const PublicDashboardPage: React.FC = () => {
  const {
    activePeriod,
    setActivePeriod,
    currentSummary,
    dailySpendingTrend,
    categoryBreakdown,
    downloadCSV,
    downloadPDF,
  } = useDemoData();
  const { isAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const currentMonth = getCurrentMonthIST();
  const effectivePeriod = isAdmin ? activePeriod : currentMonth;

  useEffect(() => {
    if (!isAdmin && activePeriod !== currentMonth) {
      setActivePeriod(currentMonth);
    }
  }, [isAdmin, activePeriod, currentMonth, setActivePeriod]);

  const [publicData, setPublicData] = useState<PublicDashboardPayload | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchPublicOverview = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiClient.get<{ success: boolean; data: PublicDashboardPayload }>(
        '/public/overview',
        { params: { period: effectivePeriod } }
      );
      if (res.success && res.data) {
        setPublicData(res.data);
      }
    } catch {
      // Offline fallback keeps local context summary
    } finally {
      setLoading(false);
    }
  }, [effectivePeriod]);

  useEffect(() => {
    void fetchPublicOverview();
  }, [fetchPublicOverview]);

  useEffect(() => {
    if (!location.hash) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const id = location.hash.slice(1);
    const timer = window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [location.hash, location.key]);

  const handleExportCsv = async () => {
    if (!isAdmin) {
      navigate('/admin/login');
      return;
    }
    try {
      await apiClient.download(
        `/public/overview/${activePeriod}/csv`,
        `EduLedger-${activePeriod}.csv`
      );
    } catch {
      downloadCSV(activePeriod);
    }
  };

  const handleExportPdf = async () => {
    if (!isAdmin) {
      navigate('/admin/login');
      return;
    }
    try {
      await apiClient.download(
        `/public/overview/${activePeriod}/pdf`,
        `EduLedger-${activePeriod}.pdf`
      );
    } catch {
      downloadPDF(activePeriod);
    }
  };

  const isPeriodPublished = publicData ? publicData.isPublished : currentSummary.isPublished;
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
      {/* Page Header with Global Month Selector & Direct User-View Export CTAs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-neutral-200">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-semibold text-neutral-900 tracking-tight">
              Expense Overview
            </h1>
            <StatusBadge
              status={isPeriodPublished ? 'Published Statement' : 'Live User View'}
              variant={isPeriodPublished ? 'published' : 'info'}
            />
          </div>
          <p className="text-xs text-neutral-600 mt-1">
            {isAdmin
              ? 'Full overview of monthly expenses · Baseline Room Fee ₹2,600/mo · Currency: INR (₹)'
              : 'Read-only current month overview of hostel mess and outside spending · Currency: INR (₹)'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isAdmin ? (
            <MonthSelector showPublicationBadge={false} />
          ) : (
            <span className="px-3 py-1.5 rounded-lg bg-white border border-neutral-200 text-xs font-medium text-neutral-700 tabular-nums">
              Current month · {currentMonth}
            </span>
          )}
          <Button
            variant="outline"
            size="sm"
            iconLeft={<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} strokeWidth={1.5} />}
            onClick={fetchPublicOverview}
          >
            Refresh
          </Button>
          {isAdmin && (
            <>
              <Button
                variant="outline"
                size="sm"
                iconLeft={<FileSpreadsheet className="w-4 h-4 text-emerald-700" strokeWidth={1.5} />}
                onClick={handleExportCsv}
                title="Export CSV report"
              >
                Export CSV
              </Button>
              <Button
                variant="primary"
                size="sm"
                iconLeft={<FileText className="w-4 h-4" strokeWidth={1.5} />}
                onClick={handleExportPdf}
                title="Download PDF report"
              >
                Download PDF
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Verified Financial KPI Cards (Room Fees & Budgets Hidden for Public View) */}
      <section aria-label="Monthly Expense Summary" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-medium text-neutral-500">
            Monthly Expense Summary · {effectivePeriod}
          </h2>
          <span className="text-xs text-neutral-500 font-mono tabular-nums">
            {isAdmin ? '9 Metrics' : '5 Public Metrics'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {isAdmin && (
            <StatCard
              title="1. Hostel Room Fee"
              amount={hostelFee}
              subtitle="₹2,600 Default Baseline"
              icon={<Home className="w-4 h-4" strokeWidth={1.5} />}
              iconBgColor="bg-neutral-100 text-neutral-800 border border-neutral-200"
              statusBadge={{
                text: publicData?.paymentLedger ? publicData.paymentLedger.hostelStatus : 'pending',
                variant: publicData?.paymentLedger?.hostelStatus === 'paid' ? 'paid' : 'pending',
              }}
            />
          )}

          <StatCard
            title={isAdmin ? '2. Mess Dining Expenses' : '1. Mess Dining Expenses'}
            amount={messExpense}
            subtitle={
              publicData?.paymentLedger?.messMode === 'fixed'
                ? 'Fixed Monthly Plan'
                : 'Per-Meal Dynamic Totals'
            }
            icon={<UtensilsCrossed className="w-4 h-4" strokeWidth={1.5} />}
            iconBgColor="bg-emerald-50 text-emerald-700 border border-emerald-200"
            statusBadge={{
              text: publicData?.paymentLedger?.messMode === 'fixed' ? 'fixed' : 'per_meal',
              variant: publicData?.paymentLedger?.messMode === 'fixed' ? 'fixed' : 'per_meal',
            }}
          />

          <StatCard
            title={isAdmin ? '3. Outside Spending' : '2. Outside Spending'}
            amount={outsideExpense}
            subtitle="Snacks, street food & deliveries"
            icon={<Receipt className="w-4 h-4" strokeWidth={1.5} />}
            iconBgColor="bg-amber-50 text-amber-800 border border-amber-200"
          />

          <StatCard
            title={isAdmin ? '4. Total Recognized Spend' : '3. Mess + Outside Total'}
            amount={isAdmin ? totalExpense : messExpense + outsideExpense}
            subtitle={isAdmin ? 'Hostel + Mess + Outside' : 'Mess Dining + Outside Living'}
            icon={<Wallet className="w-4 h-4" strokeWidth={1.5} />}
            highlight
          />

          {isAdmin && (
            <>
              <StatCard
                title="5. Monthly Budget Target"
                amount={budget}
                subtitle={budget > 0 ? 'Configured ceiling' : 'No budget limit set'}
                icon={<PiggyBank className="w-4 h-4" strokeWidth={1.5} />}
              />

              <StatCard
                title="6. Remaining Budget"
                amount={remaining}
                subtitle={isOverBudget ? 'Over budget' : 'Available balance'}
                icon={<TrendingDown className="w-4 h-4" strokeWidth={1.5} />}
                alert={isOverBudget}
              />

              <StatCard
                title="7. Budget Utilization"
                amount={0}
                subtitle={`${utilization.toFixed(1)}% of monthly budget`}
                icon={<TrendingUp className="w-4 h-4" strokeWidth={1.5} />}
                statusBadge={{
                  text: `${utilization.toFixed(1)}%`,
                  variant: isOverBudget ? 'suspended' : 'active',
                }}
              />
            </>
          )}

          <StatCard
            title={isAdmin ? '8. Average Daily Spend' : '4. Average Daily Spend'}
            amount={averageDaily}
            subtitle={averageDailySubtitle}
            icon={<Calendar className="w-4 h-4" strokeWidth={1.5} />}
          />

          <StatCard
            title={isAdmin ? '9. Highest Spending Day' : '5. Highest Spending Day'}
            amount={highestDayAmount}
            subtitle={highestDaySubtitle}
            icon={<Calendar className="w-4 h-4" strokeWidth={1.5} />}
          />
        </div>
      </section>

      {/* Day-Wise Total Expense Breakdown */}
      <section id="day-wise" aria-label="Day-Wise Expense Totals" className="scroll-mt-20 rounded-2xl bg-white border border-neutral-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-neutral-900">
              Day-Wise Total Expenses · {effectivePeriod}
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              {isAdmin
                ? 'Daily total recognized expenditure across hostel room fee, mess meals, and outside spending'
                : 'Daily hostel mess and outside spending totals'}
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums font-semibold text-neutral-900 bg-neutral-100 px-2.5 py-1 rounded border border-neutral-200">
            Total: {formatINR(isAdmin ? totalExpense : messExpense + outsideExpense)}
          </span>
        </div>

        {dailyChartData.filter((d) => (isAdmin ? d.total : d.mess + d.outside) > 0).length === 0 ? (
          <div className="p-8 text-center text-xs text-neutral-500">
            No daily expenses recorded for {effectivePeriod} yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-neutral-200 bg-neutral-50 text-neutral-500 text-[11px]">
                  <th className="py-3 px-6 font-medium">Date</th>
                  {isAdmin && <th className="py-3 px-4 font-medium text-right">Hostel Fee</th>}
                  <th className="py-3 px-4 font-medium text-right">Mess Dining</th>
                  <th className="py-3 px-4 font-medium text-right">Outside</th>
                  <th className="py-3 px-6 font-medium text-right">Day Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {dailyChartData
                  .filter((d) => (isAdmin ? d.total : d.mess + d.outside) > 0)
                  .map((day) => (
                    <tr key={day.date} className="hover:bg-neutral-50 transition-colors">
                      <td className="py-3 px-6 font-mono tabular-nums font-medium text-neutral-900">
                        {day.date}
                      </td>
                      {isAdmin && (
                        <td className="py-3 px-4 font-mono tabular-nums text-right text-neutral-600">
                          {day.hostel > 0 ? formatINR(day.hostel) : '—'}
                        </td>
                      )}
                      <td className="py-3 px-4 font-mono tabular-nums text-right text-emerald-700">
                        {day.mess > 0 ? formatINR(day.mess) : '—'}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-right text-amber-700">
                        {day.outside > 0 ? formatINR(day.outside) : '—'}
                      </td>
                      <td className="py-3 px-6 font-mono tabular-nums text-right font-semibold text-neutral-900">
                        {formatINR(isAdmin ? day.total : day.mess + day.outside)}
                      </td>
                    </tr>
                  ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-neutral-200 bg-neutral-50 font-semibold text-neutral-900">
                  <td className="py-3 px-6">Month Total</td>
                  {isAdmin && <td className="py-3 px-4 font-mono tabular-nums text-right">{formatINR(hostelFee)}</td>}
                  <td className="py-3 px-4 font-mono tabular-nums text-right text-emerald-700">{formatINR(messExpense)}</td>
                  <td className="py-3 px-4 font-mono tabular-nums text-right text-amber-700">{formatINR(outsideExpense)}</td>
                  <td className="py-3 px-6 font-mono tabular-nums text-right">
                    {formatINR(isAdmin ? totalExpense : messExpense + outsideExpense)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      {publicData && publicData.insights && publicData.insights.length > 0 && (
        <div className="p-5 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-3">
          <div className="flex items-center gap-2 text-neutral-900">
            <FileText className="w-4 h-4 text-neutral-700" strokeWidth={1.5} />
            <h2 className="text-xs font-semibold text-neutral-900">
              Monthly Spending Insights · {activePeriod}
            </h2>
          </div>
          <ul className="space-y-1.5 text-xs text-neutral-700">
            {publicData.insights.map((insight, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="text-neutral-500 font-bold">·</span>
                <span className="leading-relaxed">{insight}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 p-6 rounded-2xl bg-white border border-neutral-200 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-neutral-900">
                Daily Expenditure Run-Rate
              </h2>
              <p className="text-xs text-neutral-500">
                Day-by-day totals across room fees, dining meals, and outside living costs
              </p>
            </div>
            <span className="text-xs font-mono text-neutral-700 bg-neutral-100 px-2.5 py-1 rounded border border-neutral-200 tabular-nums">
              {activePeriod}
            </span>
          </div>

          <DailyExpenseTrendChart data={dailyChartData} />
        </div>

        <div className="p-6 rounded-2xl bg-white border border-neutral-200 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-neutral-900">
              Cost Center Distribution
            </h2>
            <p className="text-xs text-neutral-500">
              Accommodation vs Mess vs Outside Spending
            </p>
          </div>

          <ExpenseDistributionDonutChart
            hostelFee={isAdmin ? hostelFee : 0}
            messExpense={messExpense}
            outsideExpense={outsideExpense}
          />
        </div>
      </div>

      {/* Outside Spending Category Breakdown & MoM Comparison */}
      <div id="outside" className="scroll-mt-20 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-2xl bg-white border border-neutral-200 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-neutral-900">
                Outside Spending by Category
              </h2>
              <p className="text-xs text-neutral-500">
                Breakdown across food deliveries, street food, and groceries
              </p>
            </div>
            <span className="text-xs font-mono text-neutral-900 font-semibold tabular-nums">
              {formatINR(outsideExpense)}
            </span>
          </div>

          <CategoryBreakdownBarChart data={outsideBarChartData} />
        </div>

        <div className="p-6 rounded-2xl bg-white border border-neutral-200 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-neutral-900">
                Month-over-Month Trend
              </h2>
              <p className="text-xs text-neutral-500">
                Comparison against the preceding cycle
              </p>
            </div>
            {publicData?.charts?.momComparison?.hasPreviousData && (
              <span className={`text-xs font-mono font-semibold px-2 py-0.5 rounded ${publicData.charts.momComparison.percentageChange && publicData.charts.momComparison.percentageChange > 0 ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}`}>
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
            <div className="h-48 flex flex-col items-center justify-center text-center p-4 rounded-xl bg-neutral-50 border border-neutral-200 text-neutral-500 space-y-1">
              <span className="text-xs font-medium text-neutral-800">Previous Cycle Data Unavailable</span>
              <p className="text-[11px] text-neutral-500 max-w-xs">
                Comparison appears automatically once multiple months have recorded entries.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Domain Separation Footer */}
      <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 flex items-start gap-3 text-xs text-neutral-600">
        <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" strokeWidth={1.5} />
        <div className="space-y-0.5">
          <strong className="text-neutral-900 block text-xs">Edu Ledger Read-Only User View</strong>
          <p className="text-neutral-600 text-[11px] leading-relaxed">
            {isAdmin
              ? 'Hostel accommodation charges (defaulting to ₹2,600/month) remain cleanly separated from mess dining totals and outside expenses. Only verified Admin sessions can add or edit entries.'
              : 'Confidential hostel room fees, student payment ledgers, budgets, and reports are restricted to Admin accounts. Only verified Admin sessions can add or edit entries.'}
          </p>
        </div>
      </div>
    </div>
  );
};
