import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  Search,
  RefreshCw,
  Eye,
  Activity,
  PlusCircle,
  Edit,
  LogIn,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
} from 'lucide-react';
import { apiClient } from '../../services/apiClient';
import { PageHeader } from '../../components/layout/PageHeader';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { AuditAction } from '../../types';

interface AuditLogRecord {
  _id: string;
  id?: string;
  performedBy: string;
  performerEmail?: string;
  action: AuditAction;
  entityType: string;
  entityId: string;
  changesSummary: string;
  details?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  timestamp: string;
}

interface AuditStats {
  totalEvents: number;
  createEvents: number;
  updateEvents: number;
  deleteEvents: number;
  loginEvents: number;
}

interface AuditLogResponse {
  success: boolean;
  data: {
    logs: AuditLogRecord[];
    pagination: {
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    };
    stats: AuditStats;
  };
}

export const AuditLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogRecord[]>([]);
  const [stats, setStats] = useState<AuditStats>({
    totalEvents: 0,
    createEvents: 0,
    updateEvents: 0,
    deleteEvents: 0,
    loginEvents: 0,
  });
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedAction, setSelectedAction] = useState<string>('all');
  const [selectedEntity, setSelectedEntity] = useState<string>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  // Inspect Modal
  const [inspectedLog, setInspectedLog] = useState<AuditLogRecord | null>(null);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);

  const actionBadgeColors: Record<string, string> = {
    CREATE: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    UPDATE: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
    DELETE: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
    PUBLISH: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20',
    UNPUBLISH: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    LOGIN: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
    SETTINGS_CHANGE: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
  };

  const fetchAuditLogs = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const queryParams = new URLSearchParams({
        page: pagination.page.toString(),
        limit: pagination.limit.toString(),
        action: selectedAction,
        entityType: selectedEntity,
      });

      if (searchTerm.trim()) {
        queryParams.set('search', searchTerm.trim());
      }
      if (startDate) {
        queryParams.set('startDate', startDate);
      }
      if (endDate) {
        queryParams.set('endDate', endDate);
      }

      const res = await apiClient.get<AuditLogResponse>(
        `/admin/audit-logs?${queryParams.toString()}`
      );
      if (res.success && res.data) {
        setLogs(res.data.logs);
        setPagination(res.data.pagination);
        setStats(res.data.stats);
      }
    } catch (err: any) {
      setError(
        err?.message || 'Failed to retrieve administrative audit logs from server.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [
    pagination.page,
    pagination.limit,
    selectedAction,
    selectedEntity,
    searchTerm,
    startDate,
    endDate,
  ]);

  useEffect(() => {
    fetchAuditLogs();
  }, [fetchAuditLogs]);

  const handleResetFilters = () => {
    setSearchTerm('');
    setSelectedAction('all');
    setSelectedEntity('all');
    setStartDate('');
    setEndDate('');
    setPagination((p) => ({ ...p, page: 1 }));
  };

  const handleInspectLog = (log: AuditLogRecord) => {
    setInspectedLog(log);
    setIsModalOpen(true);
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Administrative Audit History"
        description="Immutable chronological log of all mutations, rate changes, mess toggles, and report publications"
      />

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl border border-slate-200 bg-white/95 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Audit Records</span>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-slate-100 border border-slate-200 text-slate-800">
              <Activity className="w-5 h-5 text-slate-800" />
            </div>
          </div>
          <div className="text-2xl font-black font-mono text-slate-950">{stats.totalEvents}</div>
          <p className="text-[11px] text-slate-500 mt-1">Immutable system events</p>
        </div>

        <div className="p-5 rounded-2xl border border-slate-200 bg-white/95 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Creation Events</span>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-emerald-50 border border-emerald-200 text-emerald-700">
              <PlusCircle className="w-5 h-5 text-emerald-700" />
            </div>
          </div>
          <div className="text-2xl font-black font-mono text-emerald-700">{stats.createEvents}</div>
          <p className="text-[11px] text-emerald-700/80 mt-1 font-medium">New records created</p>
        </div>

        <div className="p-5 rounded-2xl border border-slate-200 bg-white/95 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Modifications</span>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-blue-50 border border-blue-200 text-blue-700">
              <Edit className="w-5 h-5 text-blue-700" />
            </div>
          </div>
          <div className="text-2xl font-black font-mono text-blue-700">{stats.updateEvents}</div>
          <p className="text-[11px] text-blue-700/80 mt-1 font-medium">Updates & rate overrides</p>
        </div>

        <div className="p-5 rounded-2xl border border-slate-200 bg-white/95 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Authentication Events</span>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-purple-50 border border-purple-200 text-purple-700">
              <LogIn className="w-5 h-5 text-purple-700" />
            </div>
          </div>
          <div className="text-2xl font-black font-mono text-purple-700">{stats.loginEvents}</div>
          <p className="text-[11px] text-slate-500 mt-1 font-medium">Logins & sessions</p>
        </div>
      </div>

      {/* Cryptographic Immutability Standard Notice */}
      <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 flex items-start gap-3.5 text-xs text-indigo-950 shadow-xs">
        <ShieldCheck className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <strong className="text-indigo-950 block font-bold text-xs">Cryptographic Immutability Standard:</strong>
          <p className="text-indigo-900/90 text-xs leading-relaxed">
            Audit logs are append-only. Each entry captures the actor identity, action type, affected entity, client IP address, timestamp, and modification summary. In production, these records cannot be purged or updated by any role or API route.
          </p>
        </div>
      </div>

      {/* Filter and Table Container */}
      <div className="p-6 rounded-2xl bg-white/95 border border-slate-200 shadow-sm space-y-5">
        {/* Filter Controls Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-center">
          <div className="lg:col-span-2">
            <Input
              placeholder="Search summary, actor, or entity..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPagination((p) => ({ ...p, page: 1 }));
              }}
              leftAddon={<Search className="w-4 h-4 text-slate-400" />}
            />
          </div>

          <Select
            value={selectedAction}
            onChange={(e) => {
              setSelectedAction(e.target.value);
              setPagination((p) => ({ ...p, page: 1 }));
            }}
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
            onChange={(e) => {
              setSelectedEntity(e.target.value);
              setPagination((p) => ({ ...p, page: 1 }));
            }}
            options={[
              { value: 'all', label: 'All Entity Types' },
              { value: 'hostel_fee', label: 'Hostel Fee Records' },
              { value: 'mess_log', label: 'Mess & Meal Logs' },
              { value: 'outside_expense', label: 'Outside Expenses' },
              { value: 'budget', label: 'Budget Allocations' },
              { value: 'billing_period', label: 'Billing Period State' },
              { value: 'published_report', label: 'Published Reports' },
              { value: 'user', label: 'User Account' },
              { value: 'setting', label: 'System Settings' },
            ]}
          />

          <div>
            <Input
              type="date"
              placeholder="Start Date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPagination((p) => ({ ...p, page: 1 }));
              }}
              title="Start Date filter"
            />
          </div>

          <div className="flex items-center gap-2 justify-end">
            <Input
              type="date"
              placeholder="End Date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPagination((p) => ({ ...p, page: 1 }));
              }}
              title="End Date filter"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={handleResetFilters}
              title="Reset all filters"
            >
              Reset
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={fetchAuditLogs}
              disabled={isLoading}
              title="Refresh audit logs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <Button variant="outline" size="sm" onClick={fetchAuditLogs}>
              Retry
            </Button>
          </div>
        )}

        {/* Audit Logs Table */}
        <div className="overflow-x-auto rounded-xl border border-neutral-200">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50 text-neutral-500 text-[11px]">
                <th className="py-3 px-4 font-medium">Timestamp</th>
                <th className="py-3 px-4 font-medium">Action</th>
                <th className="py-3 px-4 font-medium">Entity type</th>
                <th className="py-3 px-4 font-medium">Performed by</th>
                <th className="py-3 px-4 font-medium">Changes summary</th>
                <th className="py-3 px-4 font-medium text-right">Client IP</th>
                <th className="py-3 px-4 font-medium text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 font-mono">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-neutral-500 font-sans">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <RefreshCw className="w-6 h-6 animate-spin text-neutral-700" strokeWidth={1.5} />
                      <span>Loading audit records from backend...</span>
                    </div>
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-neutral-500 font-sans">
                    <p className="text-sm font-medium text-neutral-700">No matching audit events found</p>
                    <p className="text-xs text-neutral-500 mt-1">Try adjusting search parameters or date range filters</p>
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log._id || log.id} className="hover:bg-neutral-50 transition-colors text-xs font-sans">
                    <td className="py-3.5 px-4 text-neutral-500 font-mono tabular-nums text-[11px] whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                          actionBadgeColors[log.action] || 'bg-neutral-100 text-neutral-700 border-neutral-200'
                        }`}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-medium text-neutral-700 font-sans">
                      {log.entityType}
                    </td>
                    <td className="py-3.5 px-4 text-neutral-900 font-mono text-[11px]">
                      {log.performerEmail || log.performedBy}
                    </td>
                    <td className="py-3.5 px-4 text-neutral-700 max-w-sm truncate" title={log.changesSummary}>
                      {log.changesSummary}
                    </td>
                    <td className="py-3.5 px-4 text-right text-neutral-500 font-mono tabular-nums text-[11px]">
                      {log.ipAddress || '127.0.0.1'}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleInspectLog(log)}
                        title="Inspect full audit record"
                      >
                        <Eye className="w-3.5 h-3.5 text-neutral-500 hover:text-neutral-900" strokeWidth={1.5} />
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Server-Side Pagination Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-neutral-200 text-xs text-neutral-500">
          <div>
            Showing{' '}
            <span className="font-semibold text-neutral-900">
              {logs.length > 0 ? (pagination.page - 1) * pagination.limit + 1 : 0}
            </span>{' '}
            to{' '}
            <span className="font-semibold text-neutral-900">
              {Math.min(pagination.page * pagination.limit, pagination.total)}
            </span>{' '}
            of <span className="font-semibold text-neutral-900">{pagination.total}</span> events
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={pagination.page <= 1 || isLoading}
              onClick={() => setPagination((p) => ({ ...p, page: p.page - 1 }))}
            >
              <ChevronLeft className="w-3.5 h-3.5 mr-1" />
              Previous
            </Button>
            <span className="px-3 py-1 font-mono tabular-nums text-[11px] bg-neutral-50 rounded border border-neutral-200 text-neutral-700">
              Page {pagination.page} / {pagination.totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={pagination.page >= pagination.totalPages || isLoading}
              onClick={() => setPagination((p) => ({ ...p, page: p.page + 1 }))}
            >
              Next
              <ChevronRight className="w-3.5 h-3.5 ml-1" />
            </Button>
          </div>
        </div>
      </div>

      {/* Audit Log Inspection Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Audit Event Details"
        maxWidth="lg"
      >
        {inspectedLog && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 p-4 rounded-xl bg-neutral-50 border border-neutral-200 text-xs">
              <div>
                <span className="text-neutral-500 block text-[11px]">Event Identifier</span>
                <span className="font-mono text-neutral-800 text-[11px] break-all">
                  {inspectedLog._id || inspectedLog.id}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 block text-[11px]">Timestamp (UTC)</span>
                <span className="font-mono text-neutral-800 text-[11px]">
                  {new Date(inspectedLog.timestamp).toISOString()}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 block text-[11px]">Action</span>
                <span
                  className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold border mt-0.5 ${
                    actionBadgeColors[inspectedLog.action] || 'bg-neutral-100 text-neutral-700 border-neutral-200'
                  }`}
                >
                  {inspectedLog.action}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 block text-[11px]">Entity Reference</span>
                <span className="font-mono text-neutral-900">
                  {inspectedLog.entityType}: {inspectedLog.entityId}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 block text-[11px]">Performed By</span>
                <span className="font-mono text-neutral-900">
                  {inspectedLog.performerEmail || inspectedLog.performedBy}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 block text-[11px]">Client IP Address</span>
                <span className="font-mono text-neutral-900">
                  {inspectedLog.ipAddress || '127.0.0.1'}
                </span>
              </div>
              {inspectedLog.userAgent && (
                <div className="col-span-2">
                  <span className="text-neutral-500 block text-[11px]">Client User Agent</span>
                  <span className="font-mono text-neutral-600 text-[10px] break-all">
                    {inspectedLog.userAgent}
                  </span>
                </div>
              )}
            </div>

            <div>
              <span className="text-neutral-700 font-semibold block text-xs mb-1">
                Summary of Changes
              </span>
              <p className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-neutral-800 leading-relaxed font-sans">
                {inspectedLog.changesSummary}
              </p>
            </div>

            {inspectedLog.details && Object.keys(inspectedLog.details).length > 0 && (
              <div>
                <span className="text-neutral-700 font-semibold block text-xs mb-1">
                  Structured Payload Metadata
                </span>
                <pre className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 text-neutral-800 font-mono text-[11px] overflow-x-auto max-h-48 leading-relaxed">
                  {JSON.stringify(inspectedLog.details, null, 2)}
                </pre>
              </div>
            )}

            <div className="flex justify-end pt-3 border-t border-neutral-200">
              <Button variant="outline" size="sm" onClick={() => setIsModalOpen(false)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
