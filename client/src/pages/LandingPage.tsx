import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ShieldCheck,
  Home,
  UtensilsCrossed,
  Receipt,
  Lock,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { CurrencyDisplay } from '../components/ui/CurrencyDisplay';
import { useDemoData } from '../context/DemoDataContext';
import { apiClient } from '../services/apiClient';

export const LandingPage: React.FC = () => {
  const { activePeriod, currentSummary } = useDemoData();
  const [liveTotalRupees, setLiveTotalRupees] = useState<number | null>(null);

  useEffect(() => {
    void apiClient
      .get<{ success: boolean; data?: { kpis?: { totalRecognizedExpenditurePaise: number } } }>(
        '/public/overview',
        { params: { period: activePeriod } }
      )
      .then((res) => {
        if (res.success && res.data?.kpis) {
          setLiveTotalRupees(res.data.kpis.totalRecognizedExpenditurePaise / 100);
        }
      })
      .catch(() => undefined);
  }, [activePeriod]);

  const displayedTotal = liveTotalRupees !== null ? liveTotalRupees : currentSummary.totalExpense;

  return (
    <div className="space-y-16 pb-12">
      {/* Hero Section */}
      <section className="text-center pt-8 sm:pt-12 max-w-4xl mx-auto space-y-6">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-neutral-100 text-neutral-700 border border-neutral-200 text-xs font-medium">
          <span>Edu Ledger · Clean Personal &amp; Hostel Accounting</span>
        </div>

        <h1 className="text-4xl sm:text-5xl font-semibold text-neutral-900 tracking-tight leading-tight">
          Financial Clarity for Student Hostel Living
        </h1>

        <p className="text-base sm:text-lg text-neutral-600 max-w-2xl mx-auto leading-relaxed">
          Track monthly hostel accommodation, daily mess dining plates and shares, and outside living expenses cleanly in INR, with open read-only summaries and Admin-only editing.
        </p>

        {/* Hero CTAs */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link to="/dashboard" className="w-full sm:w-auto">
            <Button
              variant="primary"
              size="lg"
              fullWidth
              iconRight={<ArrowRight className="w-4 h-4" strokeWidth={1.5} />}
            >
              View Expense Overview
            </Button>
          </Link>
          <Link to="/reports" className="w-full sm:w-auto">
            <Button variant="secondary" size="lg" fullWidth>
              Monthly Reports &amp; Exports
            </Button>
          </Link>
        </div>

        {/* Key Metric Snapshot Banner */}
        <div className="pt-6">
          <div className="inline-flex flex-wrap items-center justify-center gap-4 sm:gap-8 px-6 py-3 rounded-2xl bg-white border border-neutral-200 text-xs text-neutral-600">
            <div className="flex items-center gap-2">
              <span>Baseline Room Fee:</span>
              <strong className="text-neutral-900 font-mono text-sm tabular-nums">₹2,600 / mo</strong>
            </div>
            <div className="hidden sm:block text-neutral-300">|</div>
            <div className="flex items-center gap-2">
              <span>Spend ({activePeriod}):</span>
              <CurrencyDisplay amount={displayedTotal} size="sm" className="text-emerald-700" />
            </div>
            <div className="hidden sm:block text-neutral-300">|</div>
            <div className="flex items-center gap-2">
              <span>Currency:</span>
              <strong className="text-neutral-900">INR (₹)</strong>
            </div>
          </div>
        </div>
      </section>

      {/* The 3 Financial Pillars */}
      <section className="space-y-6">
        <div className="text-center max-w-xl mx-auto space-y-2">
          <h2 className="text-2xl sm:text-3xl font-semibold text-neutral-900">
            Built for Hostel, Mess &amp; Daily Living
          </h2>
          <p className="text-sm text-neutral-600">
            Edu Ledger keeps room rent, mess dining meals, and outdoor expenses in clean, separate ledgers.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 rounded-2xl bg-white border border-neutral-200">
            <div className="w-11 h-11 rounded-xl bg-neutral-100 border border-neutral-200 text-neutral-800 flex items-center justify-center mb-4">
              <Home className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <h3 className="text-base font-semibold text-neutral-900 mb-2">Hostel Accommodation</h3>
            <p className="text-xs text-neutral-600 leading-relaxed mb-4">
              Baseline fee of <strong className="text-neutral-900">₹2,600/month</strong> with individual plans, monthly tracking, and immutable cycle snapshots.
            </p>
            <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-neutral-700 space-y-1">
              <div className="flex justify-between">
                <span>Default Baseline:</span>
                <span className="font-mono font-semibold text-neutral-900 tabular-nums">₹2,600</span>
              </div>
              <div className="flex justify-between">
                <span>Past Months:</span>
                <span className="text-emerald-700 font-medium">Locked immutably</span>
              </div>
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-white border border-neutral-200">
            <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 flex items-center justify-center mb-4">
              <UtensilsCrossed className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <h3 className="text-base font-semibold text-neutral-900 mb-2">Mess &amp; Plate Sharing</h3>
            <p className="text-xs text-neutral-600 leading-relaxed mb-4">
              Track Breakfast (₹50 base, ₹25 shared by 2) and Dinner (₹70 base, ₹35 shared by 2, ₹46.67 shared by 3) via quick buttons or voice commands.
            </p>
            <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-neutral-700 space-y-1">
              <div className="flex justify-between">
                <span>Voice Support:</span>
                <span className="text-emerald-700 font-medium">Built-in Web Speech</span>
              </div>
              <div className="flex justify-between">
                <span>Modes:</span>
                <span className="text-neutral-900">Per-Meal &amp; Fixed</span>
              </div>
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-white border border-neutral-200">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center justify-center mb-4">
              <Receipt className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <h3 className="text-base font-semibold text-neutral-900 mb-2">Outside Expenses</h3>
            <p className="text-xs text-neutral-600 leading-relaxed mb-4">
              Log chai, snacks, street food, online delivery orders, and groceries by date with UPI and cash tagging.
            </p>
            <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-neutral-700 space-y-1">
              <div className="flex justify-between">
                <span>Payment Tagging:</span>
                <span className="text-neutral-900">UPI, Cash, Card</span>
              </div>
              <div className="flex justify-between">
                <span>Exports:</span>
                <span className="text-emerald-700 font-medium">Direct CSV &amp; PDF</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Admin vs Public View Banner */}
      <section className="p-8 sm:p-10 rounded-2xl bg-white border border-neutral-200">
        <div className="max-w-2xl space-y-4">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-700">
            <ShieldCheck className="w-4 h-4" strokeWidth={1.5} />
            <span>Open Overview · Admin-Only Editing</span>
          </div>
          <h2 className="text-2xl font-semibold text-neutral-900 tracking-tight">
            Simple User Overview, Full Admin Control
          </h2>
          <p className="text-sm text-neutral-600 leading-relaxed">
            Anyone visiting Edu Ledger can view the clean expense overview and download CSV or PDF summaries directly without logging in or being redirected. Only the verified Admin can log in to add or edit records.
          </p>

          <div className="pt-2 flex flex-wrap gap-3">
            <Link to="/dashboard">
              <Button variant="primary" size="md">
                Open User Overview
              </Button>
            </Link>
            <Link to="/admin/login">
              <Button variant="outline" size="md" iconLeft={<Lock className="w-4 h-4 text-neutral-700" strokeWidth={1.5} />}>
                Admin Login
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
