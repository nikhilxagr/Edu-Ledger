import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  FileSpreadsheet,
  ShieldCheck,
  Printer,
  Home,
  UtensilsCrossed,
  Receipt,
  PieChart,
  Calendar,
  RefreshCw,
  Clock,
  Lock,
} from 'lucide-react';
import { useDemoData } from '../context/DemoDataContext';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/Button';
import { CurrencyDisplay } from '../components/ui/CurrencyDisplay';
import { StatusBadge } from '../components/ui/StatusBadge';
import { MonthSelector } from '../components/ui/MonthSelector';
import { formatINR } from '../utils/currency';
import { apiClient } from '../services/apiClient';

interface PublicReportItem {
  billingPeriod: string;
  isPublished: boolean;
  version: number;
  generatedAt: string;
  publishedAt?: string;
  totalExpensePaise: number;
  totalBudgetPaise: number;
}

interface PublicOverviewResponse {
  billingPeriod: string;
  isPublished: boolean;
  publishedAt?: string;
  kpis?: {
    hostelAccommodationChargesPaise: number;
    messExpenditurePaise: number;
    outsideSpendingPaise: number;
    totalRecognizedExpenditurePaise: number;
    monthlyBudgetPaise: number;
    remainingBudgetPaise: number | null;
    budgetUtilizationPct: number;
  };
  paymentLedger?: {
    totalChargedPaise: number;
    totalPaidPaise: number;
    totalOutstandingPaise: number;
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
  };
}

export const PublicReportsPage: React.FC = () => {
  const {
    activePeriod,
    getPeriodSummary,
    dailySpendingTrend,
    downloadCSV: demoDownloadCSV,
    downloadPDF: demoDownloadPDF,
  } = useDemoData();
  const { isAdmin } = useAuth();
  const navigate = useNavigate();

  const [publishedReports, setPublishedReports] = useState<PublicReportItem[]>([]);
  const [selectedPeriod, setSelectedPeriod] = useState<string>(activePeriod);
  const [overviewData, setOverviewData] = useState<PublicOverviewResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    setSelectedPeriod(activePeriod);
  }, [activePeriod]);

  const fetchPublishedReports = useCallback(async () => {
    try {
      const res = await apiClient.get<{ success: boolean; data: PublicReportItem[] }>(
        '/public/reports'
      );
      if (res.data && res.data.length > 0) {
        setPublishedReports(res.data);
      } else {
        setPublishedReports([]);
      }
    } catch {
      setPublishedReports([]);
    }
  }, []);

  const fetchOverviewForPeriod = useCallback(async (period: string) => {
    setLoading(true);
    try {
      const res = await apiClient.get<{ success: boolean; data: PublicOverviewResponse }>(
        '/public/overview',
        { params: { period } }
      );
      if (res.success && res.data) {
        setOverviewData(res.data);
      }
    } catch {
      setOverviewData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchPublishedReports();
  }, [fetchPublishedReports]);

  useEffect(() => {
    if (selectedPeriod) {
      void fetchOverviewForPeriod(selectedPeriod);
    }
  }, [selectedPeriod, fetchOverviewForPeriod]);

  const fallbackSummary = getPeriodSummary(selectedPeriod);
  const isPublished = Boolean(overviewData?.isPublished);

  const totalExpense = overviewData?.kpis
    ? overviewData.kpis.totalRecognizedExpenditurePaise / 100
    : fallbackSummary.totalExpense;
  const hostelFee = overviewData?.kpis
    ? overviewData.kpis.hostelAccommodationChargesPaise / 100
    : fallbackSummary.hostelAccommodationFee;
  const messExpense = overviewData?.kpis
    ? overviewData.kpis.messExpenditurePaise / 100
    : fallbackSummary.totalMessExpense;
  const outsideExpense = overviewData?.kpis
    ? overviewData.kpis.outsideSpendingPaise / 100
    : fallbackSummary.totalOutsideExpense;
  const budget = overviewData?.kpis
    ? overviewData.kpis.monthlyBudgetPaise / 100
    : fallbackSummary.totalBudget;
  const remainingBudget = overviewData?.kpis
    ? (overviewData.kpis.remainingBudgetPaise ?? 0) / 100
    : fallbackSummary.remainingBudget;
  const budgetUtil = overviewData?.kpis
    ? overviewData.kpis.budgetUtilizationPct
    : fallbackSummary.budgetUtilizationPct;
  const messMode = overviewData?.paymentLedger?.messMode ?? fallbackSummary.messBillingMode;

  const charged = overviewData?.paymentLedger
    ? overviewData.paymentLedger.totalChargedPaise / 100
    : hostelFee + messExpense;
  const paid = overviewData?.paymentLedger
    ? overviewData.paymentLedger.totalPaidPaise / 100
    : charged;
  const outstanding = overviewData?.paymentLedger
    ? overviewData.paymentLedger.totalOutstandingPaise / 100
    : Math.max(0, charged - paid);

  // Report exports are restricted to Admin — normal visitors redirect to Admin Login
  const handleDownloadPDF = async () => {
    if (!isAdmin) {
      navigate('/admin/login');
      return;
    }
    try {
      await apiClient.download(
        `/public/overview/${selectedPeriod}/pdf`,
        `EduLedger-${selectedPeriod}.pdf`
      );
    } catch {
      demoDownloadPDF(selectedPeriod);
    }
  };

  const handleDownloadCSV = async () => {
    if (!isAdmin) {
      navigate('/admin/login');
      return;
    }
    try {
      await apiClient.download(
        `/public/overview/${selectedPeriod}/csv`,
        `EduLedger-${selectedPeriod}.csv`
      );
    } catch {
      demoDownloadCSV(selectedPeriod);
    }
  };

  const dayWiseRows = overviewData?.charts?.dailyTrend
    ? overviewData.charts.dailyTrend
        .map((d) => ({
          date: d.date,
          hostel: d.hostelPaise / 100,
          mess: d.messPaise / 100,
          outside: d.outsidePaise / 100,
          total: (d.hostelPaise + d.messPaise + d.outsidePaise) / 100,
        }))
        .filter((d) => d.total > 0)
    : selectedPeriod === activePeriod
    ? dailySpendingTrend.filter((d) => d.total > 0)
    : [];

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-neutral-200">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-neutral-900 tracking-tight">
            Monthly Statements &amp; Day-Wise Totals
          </h1>
          <p className="text-xs text-neutral-600 mt-1">
            View day-wise and monthly expenditure totals. PDF and CSV report exports require Admin sign-in.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <MonthSelector showPublicationBadge={false} />
          <Button
            variant="outline"
            size="sm"
            iconLeft={
              isAdmin ? (
                <FileSpreadsheet className="w-4 h-4 text-emerald-700" strokeWidth={1.5} />
              ) : (
                <Lock className="w-3.5 h-3.5 text-neutral-500" strokeWidth={1.5} />
              )
            }
            onClick={handleDownloadCSV}
            title={isAdmin ? 'Download CSV report' : 'Admin login required to download CSV'}
          >
            Download CSV
          </Button>
          <Button
            variant="primary"
            size="sm"
            iconLeft={
              isAdmin ? (
                <FileText className="w-4 h-4" strokeWidth={1.5} />
              ) : (
                <Lock className="w-3.5 h-3.5" strokeWidth={1.5} />
              )
            }
            onClick={handleDownloadPDF}
            title={isAdmin ? 'Download PDF report' : 'Admin login required to download PDF'}
          >
            Download PDF
          </Button>
        </div>
      </div>

      {/* Published Periods Quick Selector */}
      {publishedReports.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-medium text-neutral-500 flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>Published Cycles</span>
            </h2>
            {loading && <RefreshCw className="w-3.5 h-3.5 text-neutral-600 animate-spin" />}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {publishedReports.map((report) => {
              const isSelected = selectedPeriod === report.billingPeriod;
              return (
                <button
                  key={report.billingPeriod}
                  onClick={() => setSelectedPeriod(report.billingPeriod)}
                  className={`p-4 rounded-xl border text-left transition-colors ${
                    isSelected
                      ? 'bg-neutral-900 text-white border-neutral-900'
                      : 'bg-white border-neutral-200 hover:border-neutral-300 text-neutral-900'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-semibold tabular-nums">
                      Cycle: {report.billingPeriod}
                    </span>
                    <StatusBadge status="Published" variant="published" />
                  </div>
                  <div className={`flex items-baseline justify-between text-xs ${isSelected ? 'text-neutral-300' : 'text-neutral-600'}`}>
                    <span>Total Spend:</span>
                    <CurrencyDisplay
                      amount={report.totalExpensePaise / 100}
                      size="sm"
                      className={isSelected ? 'text-white' : 'text-neutral-900'}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Statement Card */}
      <div className="p-6 sm:p-8 rounded-2xl bg-white border border-neutral-200 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-neutral-200 gap-4">
          <div>
            <div className="flex items-center gap-2 text-neutral-700 text-xs font-medium mb-1">
              <ShieldCheck className="w-4 h-4 text-emerald-700" strokeWidth={1.5} />
              <span>
                {isPublished ? 'Published Statement' : 'Live Monthly Summary'} · Edu Ledger
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold text-neutral-900 tabular-nums">
              Monthly Spend Report · {selectedPeriod}
            </h2>
            {overviewData?.publishedAt && (
              <div className="flex items-center gap-1 text-xs text-neutral-500 mt-1">
                <Clock className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>Updated {new Date(overviewData.publishedAt).toLocaleDateString()}</span>
              </div>
            )}
          </div>

          <div className="text-right">
            <span className="text-xs text-neutral-500 block">Total Recognized Expenditure</span>
            <CurrencyDisplay amount={totalExpense} size="xl" className="text-neutral-900" />
          </div>
        </div>

        <div className="space-y-4">
          <h3 className="text-xs font-medium text-neutral-500">
            Cost Centers &amp; Breakdown
          </h3>

          <div className="divide-y divide-neutral-200 rounded-xl border border-neutral-200 overflow-hidden text-xs">
            <div className="p-4 bg-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-neutral-100 text-neutral-800 border border-neutral-200 flex items-center justify-center shrink-0">
                  <Home className="w-4 h-4" strokeWidth={1.5} />
                </div>
                <div>
                  <span className="font-medium text-neutral-900 block text-sm">
                    Hostel Accommodation Fee
                  </span>
                  <span className="text-neutral-500 text-[11px]">
                    Baseline room fee (₹2,600/mo standard)
                  </span>
                </div>
              </div>
              <div className="text-right">
                <CurrencyDisplay amount={hostelFee} size="md" />
              </div>
            </div>

            <div className="p-4 bg-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
                  <UtensilsCrossed className="w-4 h-4" strokeWidth={1.5} />
                </div>
                <div>
                  <span className="font-medium text-neutral-900 block text-sm">
                    Hostel Mess Dining Charges
                  </span>
                  <span className="text-neutral-500 text-[11px]">
                    {messMode === 'fixed'
                      ? 'Fixed Monthly Dining Plan'
                      : 'Per-Meal Dynamic Attendance'}
                  </span>
                </div>
              </div>
              <div className="text-right">
                <CurrencyDisplay amount={messExpense} size="md" />
              </div>
            </div>

            <div className="p-4 bg-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 flex items-center justify-center shrink-0">
                  <Receipt className="w-4 h-4" strokeWidth={1.5} />
                </div>
                <div>
                  <span className="font-medium text-neutral-900 block text-sm">
                    Outside Living &amp; Food Expenditures
                  </span>
                  <span className="text-neutral-500 text-[11px]">
                    Street food, online orders, groceries &amp; snacks
                  </span>
                </div>
              </div>
              <div className="text-right">
                <CurrencyDisplay amount={outsideExpense} size="md" />
              </div>
            </div>

            <div className="p-4 bg-neutral-50 flex items-center justify-between font-medium text-neutral-900">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-white text-neutral-800 border border-neutral-200 flex items-center justify-center shrink-0">
                  <PieChart className="w-4 h-4" strokeWidth={1.5} />
                </div>
                <div>
                  <span className="block text-sm">Monthly Budget Target</span>
                  <span className="text-neutral-500 text-[11px] font-normal tabular-nums">
                    Utilization: {budgetUtil.toFixed(1)}% · Balance: {formatINR(remainingBudget)}
                  </span>
                </div>
              </div>
              <div className="text-right">
                <CurrencyDisplay amount={budget} size="md" />
                <span className="block text-[10px] text-neutral-500 font-normal mt-0.5">
                  {budget > 0 ? (totalExpense > budget ? 'Budget Exceeded' : 'Within Budget') : 'No Target Set'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Payment Status Summary */}
        <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 space-y-2">
          <div className="flex items-center justify-between text-xs border-b border-neutral-200 pb-2">
            <span className="font-semibold text-neutral-900">
              Payment Status Summary
            </span>
            <span className="text-neutral-500 text-[11px]">
              Hostel + Mess charges vs settled receipts
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs pt-1">
            <div>
              <span className="text-neutral-500 block text-[11px]">Assessed Charges:</span>
              <CurrencyDisplay amount={charged} size="sm" className="text-neutral-900" />
            </div>
            <div>
              <span className="text-neutral-500 block text-[11px]">Amount Paid:</span>
              <CurrencyDisplay amount={paid} size="sm" className="text-emerald-700" />
            </div>
            <div>
              <span className="text-neutral-500 block text-[11px]">Outstanding:</span>
              <CurrencyDisplay amount={outstanding} size="sm" className={outstanding > 0 ? 'text-amber-700' : 'text-neutral-500'} />
            </div>
          </div>
        </div>

        {/* Day-Wise Total Expenses */}
        <div className="space-y-3">
          <h3 className="text-xs font-medium text-neutral-500">
            Day-Wise Total Expenses ({selectedPeriod})
          </h3>
          {dayWiseRows.length === 0 ? (
            <div className="p-6 rounded-xl border border-neutral-200 bg-neutral-50 text-center text-xs text-neutral-500">
              No daily expense entries recorded for {selectedPeriod} yet.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-neutral-200">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200 bg-neutral-50 text-neutral-500 text-[11px]">
                    <th className="py-2.5 px-4 font-medium">Date</th>
                    <th className="py-2.5 px-4 font-medium text-right">Hostel</th>
                    <th className="py-2.5 px-4 font-medium text-right">Mess</th>
                    <th className="py-2.5 px-4 font-medium text-right">Outside</th>
                    <th className="py-2.5 px-4 font-medium text-right">Day Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200">
                  {dayWiseRows.map((row) => (
                    <tr key={row.date} className="hover:bg-neutral-50 transition-colors">
                      <td className="py-2.5 px-4 font-mono tabular-nums font-medium text-neutral-900">
                        {row.date}
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-right text-neutral-600">
                        {row.hostel > 0 ? formatINR(row.hostel) : '—'}
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-right text-emerald-700">
                        {row.mess > 0 ? formatINR(row.mess) : '—'}
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-right text-amber-700">
                        {row.outside > 0 ? formatINR(row.outside) : '—'}
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-right font-semibold text-neutral-900">
                        {formatINR(row.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Bottom Export Bar */}
        <div className="pt-4 border-t border-neutral-200 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <span className="text-neutral-500">
            {isAdmin
              ? 'Edu Ledger · Admin export session ready'
              : 'Edu Ledger · CSV & PDF downloads require Admin login'}
          </span>
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              iconLeft={
                isAdmin ? (
                  <FileSpreadsheet className="w-4 h-4 text-emerald-700" strokeWidth={1.5} />
                ) : (
                  <Lock className="w-3.5 h-3.5 text-neutral-500" strokeWidth={1.5} />
                )
              }
              onClick={handleDownloadCSV}
            >
              Save CSV File
            </Button>
            <Button
              variant="primary"
              size="sm"
              iconLeft={
                isAdmin ? (
                  <Printer className="w-4 h-4" strokeWidth={1.5} />
                ) : (
                  <Lock className="w-3.5 h-3.5" strokeWidth={1.5} />
                )
              }
              onClick={handleDownloadPDF}
            >
              Download PDF
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
