import React, { useState } from 'react';
import { AlertCircle, UserCheck, ShieldAlert, Users, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const PrototypeBanner: React.FC = () => {
  const { role, switchPersona } = useAuth();
  const [minimized, setMinimized] = useState(false);

  if (minimized) {
    return (
      <div className="bg-indigo-950/90 border-b border-indigo-800/40 text-xs px-4 py-1 flex items-center justify-between text-indigo-300">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span><strong>Prototype Mode</strong> (In-Memory Synthetic Data) &bull; Active Role: <strong className="text-white capitalize">{role.replace('_', ' ')}</strong></span>
        </div>
        <button
          onClick={() => setMinimized(false)}
          className="underline hover:text-white transition text-xs"
        >
          Expand Persona Switcher
        </button>
      </div>
    );
  }

  return (
    <aside aria-label="Development Prototype Notice" className="bg-slate-900 border-b border-slate-800 text-xs text-slate-300 px-4 py-2 relative z-40">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-slate-300">
          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            <strong className="text-slate-100">Phase 1 UI Prototype:</strong> All data is in-memory synthetic state with a baseline hostel fee of <strong className="text-indigo-400">₹2,600/mo</strong>. Changes are not persisted to MongoDB until Phase 2/3.
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-slate-400 text-xs font-semibold uppercase tracking-wider">
            Switch Persona:
          </span>

          <div className="inline-flex rounded-lg bg-slate-950 p-0.5 border border-slate-800">
            <button
              onClick={() => switchPersona('visitor')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition flex items-center gap-1.5 ${
                role === 'public_visitor'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Public Visitor
            </button>

            <button
              onClick={() => switchPersona('student')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition flex items-center gap-1.5 ${
                role === 'public_user'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              Student (Read-Only)
            </button>

            <button
              onClick={() => switchPersona('admin')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition flex items-center gap-1.5 ${
                role === 'super_admin'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              Super Admin
            </button>
          </div>

          <button
            onClick={() => setMinimized(true)}
            className="p-1 rounded text-slate-500 hover:text-slate-300 transition"
            title="Minimize banner"
            aria-label="Minimize banner"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );
};
