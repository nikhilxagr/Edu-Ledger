import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ShieldCheck,
  Home,
  UtensilsCrossed,
  Receipt,
  Lock,
  Sparkles,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { CurrencyDisplay } from '../components/ui/CurrencyDisplay';
import { useDemoData } from '../context/DemoDataContext';

export const LandingPage: React.FC = () => {
  const { currentSummary } = useDemoData();

  return (
    <div className="space-y-20 pb-12">
      {/* Hero Section */}
      <section className="text-center pt-8 sm:pt-14 max-w-4xl mx-auto space-y-6">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Production Architecture &bull; Autumn 2026 Ready</span>
        </div>

        <h1 className="text-4xl sm:text-6xl font-extrabold text-slate-100 tracking-tight leading-tight">
          Financial Clarity for <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-cyan-400">Student Hostel Living</span>
        </h1>

        <p className="text-base sm:text-lg text-slate-400 max-w-2xl mx-auto leading-relaxed">
          The first dedicated budgeting and expense platform designed around Indian student life: strict segregation of hostel accommodation fees, deduplicated dining hall billing, and publication-controlled monthly audits.
        </p>

        {/* Hero CTAs */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
          <Link to="/dashboard" className="w-full sm:w-auto">
            <Button
              variant="primary"
              size="lg"
              fullWidth
              iconRight={<ArrowRight className="w-4 h-4" />}
            >
              Explore Public Dashboard
            </Button>
          </Link>
          <Link to="/reports" className="w-full sm:w-auto">
            <Button variant="secondary" size="lg" fullWidth>
              View Verified Monthly Reports
            </Button>
          </Link>
        </div>

        {/* Key Metric Snapshot Banner */}
        <div className="pt-8">
          <div className="inline-flex flex-wrap items-center justify-center gap-4 sm:gap-8 px-6 py-3 rounded-2xl bg-slate-900/90 border border-slate-800 text-xs text-slate-300 shadow-xl">
            <div className="flex items-center gap-2">
              <span className="text-slate-500">Baseline Room Fee:</span>
              <strong className="text-indigo-400 font-mono text-sm">₹2,600 / mo</strong>
            </div>
            <div className="hidden sm:block text-slate-700">|</div>
            <div className="flex items-center gap-2">
              <span className="text-slate-500">Current Term Spend:</span>
              <CurrencyDisplay amount={currentSummary.totalExpense} size="sm" className="text-emerald-400" />
            </div>
            <div className="hidden sm:block text-slate-700">|</div>
            <div className="flex items-center gap-2">
              <span className="text-slate-500">Currency Standard:</span>
              <strong className="text-slate-100">INR (₹) Only</strong>
            </div>
          </div>
        </div>
      </section>

      {/* The 3 Financial Pillars */}
      <section className="space-y-6">
        <div className="text-center max-w-xl mx-auto space-y-2">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-100">
            Engineered Around Real Student Realities
          </h2>
          <p className="text-sm text-slate-400">
            Generic budgeting apps treat rent and dining identically. Student Spend Tracker models hostel accounting rules with strict domain separation.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Pillar 1: Hostel Fee */}
          <div className="p-7 rounded-2xl bg-slate-900 border border-slate-800/90 shadow-lg hover:border-indigo-500/30 transition">
            <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold text-xl mb-5">
              <Home className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-100 mb-2">Hostel Accommodation</h3>
            <p className="text-xs text-slate-400 leading-relaxed mb-4">
              Configured with a baseline fee of <strong className="text-slate-200">₹2,600/month</strong> for hostel room allocation. Records are snapshotted on billing period creation to guarantee historical immutability when rates update.
            </p>
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-[11px] text-slate-300 space-y-1">
              <div className="flex justify-between">
                <span>Default Baseline:</span>
                <span className="font-mono text-indigo-400 font-bold">₹2,600</span>
              </div>
              <div className="flex justify-between">
                <span>Historical Policy:</span>
                <span className="text-emerald-400">Never silently altered</span>
              </div>
            </div>
          </div>

          {/* Pillar 2: Mess Billing */}
          <div className="p-7 rounded-2xl bg-slate-900 border border-slate-800/90 shadow-lg hover:border-emerald-500/30 transition">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-xl mb-5">
              <UtensilsCrossed className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-100 mb-2">Hostel Mess Management</h3>
            <p className="text-xs text-slate-400 leading-relaxed mb-4">
              Supports two mutually exclusive dining hall billing modes: <strong className="text-slate-200">Per-Meal Billing</strong> (breakfast, lunch, snacks, dinner) vs. <strong className="text-slate-200">Fixed Monthly Mess Fee</strong>, with zero double-charging.
            </p>
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-[11px] text-slate-300 space-y-1">
              <div className="flex justify-between">
                <span>Deduplication Guard:</span>
                <span className="text-emerald-400">Strict mode exclusivity</span>
              </div>
              <div className="flex justify-between">
                <span>Supported Meals:</span>
                <span className="text-slate-400">Breakfast, Lunch, Snacks, Dinner</span>
              </div>
            </div>
          </div>

          {/* Pillar 3: Outside Spending */}
          <div className="p-7 rounded-2xl bg-slate-900 border border-slate-800/90 shadow-lg hover:border-amber-500/30 transition">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center font-bold text-xl mb-5">
              <Receipt className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-100 mb-2">Outside Hostel Spending</h3>
            <p className="text-xs text-slate-400 leading-relaxed mb-4">
              Tracks day-to-day student expenses across street food, food delivery (Zomato/Swiggy), fruits & groceries, chai sessions, stationery, and laundry, with native UPI & cash tagging.
            </p>
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-[11px] text-slate-300 space-y-1">
              <div className="flex justify-between">
                <span>Payment Tracking:</span>
                <span className="text-amber-400">UPI, Cash, Cards, Net Banking</span>
              </div>
              <div className="flex justify-between">
                <span>Categorization:</span>
                <span className="text-slate-400">7 Fine-grained student categories</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Role-Based Transparency Showcase */}
      <section className="p-8 sm:p-12 rounded-3xl bg-slate-900/60 border border-slate-800 shadow-2xl relative overflow-hidden">
        <div className="max-w-2xl space-y-4">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-400 uppercase tracking-wider">
            <ShieldCheck className="w-4 h-4" />
            <span>Three-Tier Access Control</span>
          </div>
          <h2 className="text-3xl font-extrabold text-slate-100 tracking-tight">
            Public Transparency, Ironclad Administrative Control
          </h2>
          <p className="text-sm text-slate-400 leading-relaxed">
            Public visitors and registered students browse verified, published monthly summaries and download server-generated PDF/CSV reports without authentication hurdles. Only the Super Admin possesses mutation privileges.
          </p>

          <div className="pt-4 flex flex-wrap gap-4">
            <Link to="/dashboard">
              <Button variant="primary" size="md">
                Launch Public Dashboard
              </Button>
            </Link>
            <Link to="/admin/login">
              <Button variant="outline" size="md" iconLeft={<Lock className="w-4 h-4 text-indigo-400" />}>
                Super Admin Access
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
