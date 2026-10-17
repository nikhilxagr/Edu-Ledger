import React from 'react';
import { formatINR } from './utils/currency';

export const App: React.FC = () => {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col justify-between">
      {/* Navigation Bar */}
      <header className="border-b border-slate-200 bg-white/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white font-bold shadow-md shadow-indigo-200">
              ₹
            </div>
            <div>
              <span className="text-lg font-bold text-slate-900 tracking-tight">Student Spend Tracker</span>
              <span className="hidden sm:inline-block ml-2 px-2 py-0.5 text-xs font-semibold bg-indigo-50 text-indigo-700 rounded-full border border-indigo-200/60">
                Phase 0 Architecture
              </span>
            </div>
          </div>
          <div className="flex items-center space-x-4">
            <a
              href="#docs"
              className="text-sm font-medium text-slate-600 hover:text-indigo-600 transition"
            >
              Architecture Docs
            </a>
            <span className="text-xs px-2.5 py-1 bg-emerald-50 text-emerald-700 font-medium rounded-md border border-emerald-200">
              Default Hostel Fee: {formatINR(2600)}/mo
            </span>
          </div>
        </div>
      </header>

      {/* Main Hero Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 flex-grow">
        <div className="text-center max-w-3xl mx-auto mb-12">
          <h1 className="text-4xl sm:text-5xl font-extrabold text-slate-900 tracking-tight mb-4">
            Financial Transparency for <span className="text-indigo-600">Student Living</span>
          </h1>
          <p className="text-lg text-slate-600">
            A production-ready full-stack platform managing monthly hostel fees, mess billing with zero duplicate charges, outside living expenses, and publication-controlled financial auditing.
          </p>
        </div>

        {/* Feature Highlights Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          <div className="p-6 rounded-2xl bg-white border border-slate-200/80 shadow-sm hover:shadow-md transition">
            <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold text-xl mb-4">
              🏠
            </div>
            <h2 className="text-xl font-bold text-slate-900 mb-2">Hostel Accommodation</h2>
            <p className="text-sm text-slate-600 mb-3">
              Separate from mess fees with a baseline rate of {formatINR(2600)}/month. Preserved historically without retroactive mutation.
            </p>
            <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 px-2 py-1 rounded">
              Immutable Snapshots
            </span>
          </div>

          <div className="p-6 rounded-2xl bg-white border border-slate-200/80 shadow-sm hover:shadow-md transition">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-xl mb-4">
              🍽️
            </div>
            <h2 className="text-xl font-bold text-slate-900 mb-2">Mess Management</h2>
            <p className="text-sm text-slate-600 mb-3">
              Mutually exclusive billing modes: Fixed monthly fee vs Per-meal billing. Deduplication rules guarantee zero double-charging.
            </p>
            <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-2 py-1 rounded">
              Deduplication Guard
            </span>
          </div>

          <div className="p-6 rounded-2xl bg-white border border-slate-200/80 shadow-sm hover:shadow-md transition">
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold text-xl mb-4">
              📊
            </div>
            <h2 className="text-xl font-bold text-slate-900 mb-2">Audit & Reporting</h2>
            <p className="text-sm text-slate-600 mb-3">
              Three-tier RBAC (Public, Registered User, Super Admin). Download verified server-generated PDF & CSV reports for published periods.
            </p>
            <span className="text-xs font-semibold text-amber-600 bg-amber-50 px-2 py-1 rounded">
              Audited & Published
            </span>
          </div>
        </div>

        {/* Phase 0 Status Box */}
        <div id="docs" className="bg-slate-900 text-white rounded-2xl p-8 shadow-xl">
          <div className="flex items-center justify-between flex-wrap gap-4 mb-6">
            <div>
              <span className="text-xs uppercase tracking-wider text-indigo-400 font-semibold">Architecture Gate</span>
              <h3 className="text-2xl font-bold text-white">Phase 0 Documentation Complete</h3>
            </div>
            <div className="flex items-center space-x-2">
              <span className="inline-block w-3 h-3 bg-emerald-400 rounded-full animate-pulse"></span>
              <span className="text-sm font-medium text-emerald-300">Specifications Verified</span>
            </div>
          </div>
          <p className="text-slate-300 text-sm mb-6">
            All system specifications, threat modeling, database schemas, and REST endpoint contracts have been architected in the <code>docs/</code> directory.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center text-xs">
            <div className="bg-slate-800/80 p-3 rounded-lg border border-slate-700">
              <div className="font-mono font-bold text-indigo-300">PROJECT_SPEC.md</div>
              <div className="text-slate-400 mt-1">Requirements</div>
            </div>
            <div className="bg-slate-800/80 p-3 rounded-lg border border-slate-700">
              <div className="font-mono font-bold text-indigo-300">ARCHITECTURE.md</div>
              <div className="text-slate-400 mt-1">C4 & Security</div>
            </div>
            <div className="bg-slate-800/80 p-3 rounded-lg border border-slate-700">
              <div className="font-mono font-bold text-indigo-300">DATABASE_DESIGN.md</div>
              <div className="text-slate-400 mt-1">MongoDB Schemas</div>
            </div>
            <div className="bg-slate-800/80 p-3 rounded-lg border border-slate-700">
              <div className="font-mono font-bold text-indigo-300">API_SPEC.md</div>
              <div className="text-slate-400 mt-1">REST Contracts</div>
            </div>
            <div className="bg-slate-800/80 p-3 rounded-lg border border-slate-700">
              <div className="font-mono font-bold text-indigo-300">IMPLEMENTATION_PLAN.md</div>
              <div className="text-slate-400 mt-1">Execution Gates</div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
        Student Spend Tracker &bull; Architected with INR (₹) Currency Standards &bull; Ready for Phase 1
      </footer>
    </div>
  );
};

export default App;
