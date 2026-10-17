import React, { useState } from 'react';
import {
  ShieldCheck,
  Search,
} from 'lucide-react';
import { useDemoData } from '../../context/DemoDataContext';
import { PageHeader } from '../../components/layout/PageHeader';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { AuditAction } from '../../types';

export const AuditLogsPage: React.FC = () => {
  const { auditLogs } = useDemoData();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedAction, setSelectedAction] = useState<string>('all');
  const [selectedEntity, setSelectedEntity] = useState<string>('all');

  const filteredLogs = auditLogs.filter((log) => {
    const matchesSearch =
      log.details.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.performedByName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.entityId.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesAction = selectedAction === 'all' || log.action === selectedAction;
    const matchesEntity = selectedEntity === 'all' || log.entityType === selectedEntity;
    return matchesSearch && matchesAction && matchesEntity;
  });

  const actionBadgeColors: Record<AuditAction, string> = {
    CREATE: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    UPDATE: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
    DELETE: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
    PUBLISH: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20',
    UNPUBLISH: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    LOGIN: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
    SETTINGS_CHANGE: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Administrative Audit History"
        description="Immutable chronological log of all mutations, rate changes, mess toggles, and report publications"
      />

      {/* Audit Guarantee Card */}
      <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex items-start gap-3 text-xs text-slate-300">
        <ShieldCheck className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <strong className="text-slate-100 block">Cryptographic Immutability Standard:</strong>
          <p className="text-slate-400 text-[11px] leading-relaxed">
            Audit logs are append-only. Each entry captures the actor identity, action type, affected entity, client IP address, timestamp, and modification payload. In production, these records cannot be purged or updated by any role.
          </p>
        </div>
      </div>

      {/* Filter and Table Container */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input
            placeholder="Search audit trail..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            leftAddon={<Search className="w-4 h-4" />}
          />

          <Select
            value={selectedAction}
            onChange={(e) => setSelectedAction(e.target.value)}
            options={[
              { value: 'all', label: 'All Action Types' },
              { value: 'CREATE', label: 'CREATE' },
              { value: 'UPDATE', label: 'UPDATE' },
              { value: 'DELETE', label: 'DELETE' },
              { value: 'PUBLISH', label: 'PUBLISH' },
              { value: 'UNPUBLISH', label: 'UNPUBLISH' },
              { value: 'LOGIN', label: 'LOGIN' },
              { value: 'SETTINGS_CHANGE', label: 'SETTINGS_CHANGE' },
            ]}
          />

          <Select
            value={selectedEntity}
            onChange={(e) => setSelectedEntity(e.target.value)}
            options={[
              { value: 'all', label: 'All Entity Types' },
              { value: 'hostel_fee', label: 'Hostel Fee Records' },
              { value: 'mess_log', label: 'Mess & Meal Logs' },
              { value: 'outside_expense', label: 'Outside Expenses' },
              { value: 'budget', label: 'Budget Allocations' },
              { value: 'billing_period', label: 'Billing Period State' },
              { value: 'user', label: 'User Account' },
              { value: 'setting', label: 'System Settings' },
            ]}
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/40 text-slate-400 uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4 font-semibold">Timestamp</th>
                <th className="py-3 px-4 font-semibold">Action</th>
                <th className="py-3 px-4 font-semibold">Entity Type</th>
                <th className="py-3 px-4 font-semibold">Performed By</th>
                <th className="py-3 px-4 font-semibold">Details / Summary</th>
                <th className="py-3 px-4 font-semibold text-right">Client IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono">
              {filteredLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-800/30 transition text-[11px]">
                  <td className="py-3 px-4 text-slate-400 whitespace-nowrap">
                    {new Date(log.timestamp).toLocaleString()}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                        actionBadgeColors[log.action] || 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {log.action}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-sans text-slate-300 font-semibold">
                    {log.entityType}
                  </td>
                  <td className="py-3 px-4 font-sans text-slate-200 font-medium">
                    {log.performedByName}
                  </td>
                  <td className="py-3 px-4 font-sans text-slate-300 max-w-md truncate">
                    {log.details}
                  </td>
                  <td className="py-3 px-4 text-right text-slate-500">
                    {log.ipAddress || '127.0.0.1'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
