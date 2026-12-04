import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldAlert,
  Search,
  Users,
  UserCheck,
  UserX,
  Shield,
  RefreshCw,
  Clock,
  Eye,
  KeyRound,
  Lock,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { apiClient } from '../../services/apiClient';
import { useAuth } from '../../context/AuthContext';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { StudentRosterPanel } from '../../components/admin/StudentRosterPanel';

interface SafeUserRecord {
  _id: string;
  id?: string;
  displayName: string;
  email: string;
  role: 'super_admin' | 'public_user';
  status: 'active' | 'suspended';
  tokenVersion?: number;
  sessionsRevokedAt?: string;
  lastLoginAt?: string;
  createdAt: string;
  updatedAt: string;
}

interface UserStats {
  total: number;
  active: number;
  suspended: number;
  admins: number;
}

interface UserListResponse {
  success: boolean;
  data: {
    users: SafeUserRecord[];
    pagination: {
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    };
    stats: UserStats;
  };
}

interface UserDetailResponse {
  success: boolean;
  data: {
    user: SafeUserRecord;
    recentActivity: Array<{
      _id: string;
      action: string;
      entityType: string;
      changesSummary: string;
      timestamp: string;
      ipAddress?: string;
    }>;
  };
}

export const UserManagementPage: React.FC = () => {
  const { currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState<'accounts' | 'roster'>('accounts');

  const [users, setUsers] = useState<SafeUserRecord[]>([]);
  const [stats, setStats] = useState<UserStats>({ total: 0, active: 0, suspended: 0, admins: 0 });
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 10, totalPages: 1 });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Filters and search
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Modals state
  const [selectedUserDetail, setSelectedUserDetail] = useState<UserDetailResponse['data'] | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState<boolean>(false);
  const [isDetailLoading, setIsDetailLoading] = useState<boolean>(false);

  const [statusModal, setStatusModal] = useState<{
    isOpen: boolean;
    user: SafeUserRecord | null;
    nextStatus: 'active' | 'suspended';
    reason: string;
    isLoading: boolean;
  }>({
    isOpen: false,
    user: null,
    nextStatus: 'suspended',
    reason: '',
    isLoading: false,
  });

  const [revokeModal, setRevokeModal] = useState<{
    isOpen: boolean;
    user: SafeUserRecord | null;
    isLoading: boolean;
  }>({
    isOpen: false,
    user: null,
    isLoading: false,
  });

  const [notification, setNotification] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const fetchUsers = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const queryParams = new URLSearchParams({
        page: pagination.page.toString(),
        limit: pagination.limit.toString(),
        status: statusFilter,
        role: roleFilter,
        sortBy,
        sortOrder,
      });

      if (searchTerm.trim()) {
        queryParams.set('search', searchTerm.trim());
      }

      const res = await apiClient.get<UserListResponse>(`/admin/users?${queryParams.toString()}`);
      if (res.success && res.data) {
        setUsers(res.data.users);
        setPagination(res.data.pagination);
        setStats(res.data.stats);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to fetch registered users. Please check backend connection.');
    } finally {
      setIsLoading(false);
    }
  }, [pagination.page, pagination.limit, statusFilter, roleFilter, sortBy, sortOrder, searchTerm]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleOpenStatusModal = (user: SafeUserRecord, nextStatus: 'active' | 'suspended') => {
    setStatusModal({
      isOpen: true,
      user,
      nextStatus,
      reason: '',
      isLoading: false,
    });
  };

  const handleConfirmStatusChange = async () => {
    if (!statusModal.user) return;
    const userId = statusModal.user._id || statusModal.user.id!;

    setStatusModal((prev) => ({ ...prev, isLoading: true }));
    try {
      const res = await apiClient.patch<{ success: boolean; message: string }>(
        `/admin/users/${userId}/status`,
        {
          status: statusModal.nextStatus,
          reason: statusModal.reason.trim() || undefined,
        }
      );

      setNotification({
        type: 'success',
        message: res.message || `Account successfully set to ${statusModal.nextStatus}.`,
      });

      setStatusModal({ isOpen: false, user: null, nextStatus: 'suspended', reason: '', isLoading: false });
      await fetchUsers();
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err?.message || 'Failed to update account status.',
      });
      setStatusModal((prev) => ({ ...prev, isLoading: false }));
    }
  };

  const handleOpenRevokeModal = (user: SafeUserRecord) => {
    setRevokeModal({
      isOpen: true,
      user,
      isLoading: false,
    });
  };

  const handleConfirmRevokeSessions = async () => {
    if (!revokeModal.user) return;
    const userId = revokeModal.user._id || revokeModal.user.id!;

    setRevokeModal((prev) => ({ ...prev, isLoading: true }));
    try {
      const res = await apiClient.post<{ success: boolean; message: string }>(
        `/admin/users/${userId}/revoke-sessions`
      );

      setNotification({
        type: 'success',
        message: res.message || 'All active sessions for this account have been terminated.',
      });

      setRevokeModal({ isOpen: false, user: null, isLoading: false });
      await fetchUsers();
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err?.message || 'Failed to revoke user sessions.',
      });
      setRevokeModal((prev) => ({ ...prev, isLoading: false }));
    }
  };

  const handleViewDetails = async (user: SafeUserRecord) => {
    const userId = user._id || user.id!;
    setIsDetailLoading(true);
    setIsDetailModalOpen(true);
    setSelectedUserDetail(null);

    try {
      const res = await apiClient.get<UserDetailResponse>(`/admin/users/${userId}`);
      if (res.success && res.data) {
        setSelectedUserDetail(res.data);
      }
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err?.message || 'Failed to load user profile details.',
      });
      setIsDetailModalOpen(false);
    } finally {
      setIsDetailLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="User Administration & Roles"
        description="Inspect registered students, enforce role-based access control, manage account statuses, and provision roster identities"
      />

      <div className="inline-flex rounded-lg border border-neutral-200 bg-neutral-50 p-1">
        <button
          type="button"
          onClick={() => setActiveTab('accounts')}
          className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
            activeTab === 'accounts'
              ? 'bg-neutral-900 text-white'
              : 'text-neutral-600 hover:text-neutral-900'
          }`}
        >
          User accounts & sessions
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('roster')}
          className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
            activeTab === 'roster'
              ? 'bg-neutral-900 text-white'
              : 'text-neutral-600 hover:text-neutral-900'
          }`}
        >
          Student roster & provisioning
        </button>
      </div>

      {activeTab === 'roster' ? (
        <StudentRosterPanel onUsersChanged={fetchUsers} />
      ) : (
        <>

      {/* Notifications Banner */}
      {notification && (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between text-xs transition-all ${
            notification.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {notification.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            )}
            <span>{notification.message}</span>
          </div>
          <button
            onClick={() => setNotification(null)}
            className="text-neutral-500 hover:text-neutral-900 font-semibold ml-4"
          >
            ✕
          </button>
        </div>
      )}

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl border border-slate-200 bg-white/95 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Registered</span>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-slate-100 border border-slate-200 text-slate-800">
              <Users className="w-5 h-5 text-slate-800" />
            </div>
          </div>
          <div className="text-2xl font-black font-mono text-slate-950">{stats.total}</div>
          <p className="text-[11px] text-slate-500 mt-1">All registered accounts</p>
        </div>

        <div className="p-5 rounded-2xl border border-slate-200 bg-white/95 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Active Accounts</span>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-emerald-50 border border-emerald-200 text-emerald-700">
              <UserCheck className="w-5 h-5 text-emerald-700" />
            </div>
          </div>
          <div className="text-2xl font-black font-mono text-emerald-700">{stats.active}</div>
          <p className="text-[11px] text-emerald-700/80 mt-1 font-medium">Authorized to access platform</p>
        </div>

        <div className="p-5 rounded-2xl border border-slate-200 bg-white/95 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Suspended Accounts</span>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-rose-50 border border-rose-200 text-rose-700">
              <UserX className="w-5 h-5 text-rose-700" />
            </div>
          </div>
          <div className="text-2xl font-black font-mono text-rose-700">{stats.suspended}</div>
          <p className="text-[11px] text-rose-700/80 mt-1 font-medium">Locked from protected features</p>
        </div>

        <div className="p-5 rounded-2xl border border-slate-200 bg-white/95 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Super Administrators</span>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-amber-50 border border-amber-200 text-amber-700">
              <Shield className="w-5 h-5 text-amber-700" />
            </div>
          </div>
          <div className="text-2xl font-black font-mono text-slate-950">{stats.admins}</div>
          <p className="text-[11px] text-slate-500 mt-1 font-medium">Seeded governance staff</p>
        </div>
      </div>

      {/* RBAC Security Disclaimer */}
      <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 flex items-start gap-3.5 text-xs text-indigo-950 shadow-xs">
        <ShieldAlert className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <strong className="text-indigo-950 block font-bold text-xs">RBAC & Data Preservation Standard:</strong>
          <p className="text-indigo-900/90 text-xs leading-relaxed">
            Registered students hold the immutable <code>public_user</code> role and are strictly prohibited from mutating financial records or accessing administrative routes. Suspending an account terminates its active sessions immediately while preserving historical financial records, meal attendance, and published reports.
          </p>
        </div>
      </div>

      {/* Filter and Table Container */}
      <div className="p-6 rounded-2xl bg-white/95 border border-slate-200 shadow-sm space-y-5">
        {/* Controls Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-center">
          <div className="lg:col-span-2">
            <Input
              placeholder="Search by name or email..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPagination((p) => ({ ...p, page: 1 }));
              }}
              leftAddon={<Search className="w-4 h-4 text-slate-400" />}
            />
          </div>

          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPagination((p) => ({ ...p, page: 1 }));
            }}
            options={[
              { value: 'all', label: 'Status: All Accounts' },
              { value: 'active', label: 'Status: Active Only' },
              { value: 'suspended', label: 'Status: Suspended Only' },
            ]}
          />

          <Select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPagination((p) => ({ ...p, page: 1 }));
            }}
            options={[
              { value: 'all', label: 'Role: All Roles' },
              { value: 'public_user', label: 'Role: Public Students' },
              { value: 'super_admin', label: 'Role: Super Admins' },
            ]}
          />

          <div className="flex items-center gap-2 justify-end">
            <Select
              value={`${sortBy}:${sortOrder}`}
              onChange={(e) => {
                const [sb, so] = e.target.value.split(':');
                setSortBy(sb);
                setSortOrder(so as 'asc' | 'desc');
              }}
              options={[
                { value: 'createdAt:desc', label: 'Registered: Newest' },
                { value: 'createdAt:asc', label: 'Registered: Oldest' },
                { value: 'displayName:asc', label: 'Name: A-Z' },
                { value: 'displayName:desc', label: 'Name: Z-A' },
                { value: 'lastLoginAt:desc', label: 'Last Login: Recent' },
              ]}
            />
            <Button
              variant="outline"
              size="sm"
              onClick={fetchUsers}
              disabled={isLoading}
              title="Refresh users"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>

        {/* Error State */}
        {error && (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <Button variant="outline" size="sm" onClick={fetchUsers}>
              Retry
            </Button>
          </div>
        )}

        {/* Users Table */}
        <div className="overflow-x-auto rounded-xl border border-neutral-200">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50 text-neutral-500 text-[11px]">
                <th className="py-3 px-4 font-medium">User</th>
                <th className="py-3 px-4 font-medium">Email</th>
                <th className="py-3 px-4 font-medium">Role</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Registered</th>
                <th className="py-3 px-4 font-medium">Last login</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 font-mono">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-neutral-500 font-sans">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <RefreshCw className="w-6 h-6 animate-spin text-neutral-700" strokeWidth={1.5} />
                      <span>Loading accounts from backend database...</span>
                    </div>
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-neutral-500 font-sans">
                    <p className="text-sm font-medium text-neutral-800">No matching user accounts found</p>
                    <p className="text-xs text-neutral-500 mt-1">Try refining your search terms or filters</p>
                  </td>
                </tr>
              ) : (
                users.map((user) => {
                  const isCurrentAdmin =
                    currentUser && (currentUser.id === user._id || currentUser.id === user.id);
                  const isSuperAdmin = user.role === 'super_admin';

                  return (
                    <tr key={user._id || user.id} className="hover:bg-neutral-50 transition-colors text-xs font-sans">
                      <td className="py-3.5 px-4 font-semibold text-neutral-900 flex items-center gap-2">
                        <span>{user.displayName}</span>
                        {isCurrentAdmin && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-neutral-900 text-white">
                            You
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-neutral-700 font-mono text-[11px]">
                        <span className="inline-flex items-center gap-1.5" title="Confidential admin view only">
                          <Lock className="w-3 h-3 text-neutral-400" strokeWidth={1.5} />
                          {user.email}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                            isSuperAdmin
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-neutral-100 text-neutral-700 border border-neutral-200'
                          }`}
                        >
                          {user.role.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge
                          status={user.status}
                          variant={user.status === 'active' ? 'active' : 'suspended'}
                        />
                      </td>
                      <td className="py-3.5 px-4 text-neutral-500 font-mono tabular-nums text-[11px]">
                        {new Date(user.createdAt).toLocaleDateString()}
                      </td>
                      <td className="py-3.5 px-4 text-neutral-500 font-mono tabular-nums text-[11px]">
                        {user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString() : 'Never'}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Inspect Details Button */}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleViewDetails(user)}
                            title="View Account Details & Audit Trail"
                          >
                            <Eye className="w-3.5 h-3.5 text-neutral-500 hover:text-neutral-900" strokeWidth={1.5} />
                          </Button>

                          {/* Revoke Sessions Button */}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleOpenRevokeModal(user)}
                            title="Invalidate Active Sessions"
                          >
                            <KeyRound className="w-3.5 h-3.5 text-amber-700 hover:text-amber-900" strokeWidth={1.5} />
                          </Button>

                          {/* Suspend / Activate Button */}
                          {isCurrentAdmin ? (
                            <span className="text-[10px] text-neutral-500 px-2">Protected</span>
                          ) : (
                            <Button
                              variant={user.status === 'active' ? 'outline' : 'secondary'}
                              size="sm"
                              onClick={() =>
                                handleOpenStatusModal(
                                  user,
                                  user.status === 'active' ? 'suspended' : 'active'
                                )
                              }
                            >
                              {user.status === 'active' ? 'Suspend' : 'Activate'}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Server-Side Pagination Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-neutral-200 text-xs text-neutral-500">
          <div>
            Showing{' '}
            <span className="font-semibold text-neutral-900">
              {users.length > 0 ? (pagination.page - 1) * pagination.limit + 1 : 0}
            </span>{' '}
            to{' '}
            <span className="font-semibold text-neutral-900">
              {Math.min(pagination.page * pagination.limit, pagination.total)}
            </span>{' '}
            of <span className="font-semibold text-neutral-900">{pagination.total}</span> accounts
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

      {/* Account Details & Audit History Modal */}
      <Modal
        isOpen={isDetailModalOpen}
        onClose={() => setIsDetailModalOpen(false)}
        title="User Account Details & Governance History"
        maxWidth="lg"
      >
        {isDetailLoading || !selectedUserDetail ? (
          <div className="py-12 text-center text-neutral-500">
            <RefreshCw className="w-6 h-6 animate-spin text-neutral-700 mx-auto mb-2" strokeWidth={1.5} />
            <span>Loading user details...</span>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Identity Grid */}
            <div className="grid grid-cols-2 gap-4 p-4 rounded-xl bg-neutral-50 border border-neutral-200 text-xs">
              <div>
                <span className="text-neutral-500 block text-[11px]">Display Name</span>
                <span className="font-semibold text-neutral-900 text-sm">
                  {selectedUserDetail.user.displayName}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 block text-[11px]">Email Address</span>
                <span className="font-mono text-neutral-800 text-xs">
                  {selectedUserDetail.user.email}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 block text-[11px]">Role</span>
                <span className="font-semibold text-neutral-900">
                  {selectedUserDetail.user.role.replace('_', ' ')}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 block text-[11px]">Account Status</span>
                <StatusBadge
                  status={selectedUserDetail.user.status}
                  variant={selectedUserDetail.user.status === 'active' ? 'active' : 'suspended'}
                />
              </div>
              <div>
                <span className="text-neutral-500 block text-[11px]">Registration Date</span>
                <span className="font-mono tabular-nums text-neutral-700">
                  {new Date(selectedUserDetail.user.createdAt).toLocaleString()}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 block text-[11px]">Last Authenticated</span>
                <span className="font-mono tabular-nums text-neutral-700">
                  {selectedUserDetail.user.lastLoginAt
                    ? new Date(selectedUserDetail.user.lastLoginAt).toLocaleString()
                    : 'Never'}
                </span>
              </div>
            </div>

            {/* Recent Audit Timeline */}
            <div>
              <h4 className="text-xs font-semibold text-neutral-700 mb-3 flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 text-neutral-600" strokeWidth={1.5} />
                Recent audit trail for account
              </h4>

              {selectedUserDetail.recentActivity.length === 0 ? (
                <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 text-center text-xs text-neutral-500">
                  No administrative actions logged for this account yet.
                </div>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {selectedUserDetail.recentActivity.map((act) => (
                    <div
                      key={act._id}
                      className="p-3 rounded-lg bg-neutral-50 border border-neutral-200 text-xs flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-neutral-200 text-neutral-800 border border-neutral-300">
                            {act.action}
                          </span>
                          <span className="text-[11px] text-neutral-600">
                            {act.changesSummary}
                          </span>
                        </div>
                      </div>
                      <span className="text-[10px] text-neutral-500 font-mono tabular-nums shrink-0">
                        {new Date(act.timestamp).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end pt-3 border-t border-neutral-200">
              <Button variant="outline" size="sm" onClick={() => setIsDetailModalOpen(false)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Status Change Confirmation Dialog */}
      <Modal
        isOpen={statusModal.isOpen}
        onClose={() => setStatusModal((prev) => ({ ...prev, isOpen: false }))}
        title={statusModal.nextStatus === 'suspended' ? 'Suspend Account' : 'Reactivate Account'}
        maxWidth="sm"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                statusModal.nextStatus === 'suspended'
                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              }`}
            >
              {statusModal.nextStatus === 'suspended' ? (
                <UserX className="w-5 h-5" strokeWidth={1.5} />
              ) : (
                <UserCheck className="w-5 h-5" strokeWidth={1.5} />
              )}
            </div>
            <div className="space-y-1 pt-0.5">
              <p className="text-sm font-semibold text-neutral-900">
                {statusModal.nextStatus === 'suspended'
                  ? `Are you sure you want to suspend ${statusModal.user?.displayName}?`
                  : `Reactivate ${statusModal.user?.displayName}?`}
              </p>
              <p className="text-xs text-neutral-600 leading-relaxed">
                {statusModal.nextStatus === 'suspended'
                  ? 'Suspension will invalidate all active sessions immediately. Historical expenses, fees, and reports remain preserved.'
                  : 'Reactivation will restore account login privileges.'}
              </p>
            </div>
          </div>

          <div>
            <label className="text-[11px] font-medium text-neutral-600 block mb-1">
              Administrative Reason (Optional)
            </label>
            <Input
              placeholder="e.g. End of semester / access review"
              value={statusModal.reason}
              onChange={(e) => setStatusModal((prev) => ({ ...prev, reason: e.target.value }))}
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-neutral-200">
            <Button
              variant="outline"
              size="sm"
              disabled={statusModal.isLoading}
              onClick={() => setStatusModal((prev) => ({ ...prev, isOpen: false }))}
            >
              Cancel
            </Button>
            <Button
              variant={statusModal.nextStatus === 'suspended' ? 'danger' : 'primary'}
              size="sm"
              isLoading={statusModal.isLoading}
              onClick={handleConfirmStatusChange}
            >
              {statusModal.nextStatus === 'suspended' ? 'Confirm Suspension' : 'Confirm Activation'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Revoke Sessions Confirmation Dialog */}
      <ConfirmDialog
        isOpen={revokeModal.isOpen}
        onClose={() => setRevokeModal((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={handleConfirmRevokeSessions}
        title="Revoke Active Sessions"
        message={`Are you sure you want to terminate all active login sessions for ${revokeModal.user?.displayName} (${revokeModal.user?.email})? Any open browser tabs or mobile devices will be logged out immediately.`}
        confirmLabel="Revoke Sessions"
        variant="danger"
        isLoading={revokeModal.isLoading}
      />
        </>
      )}
    </div>
  );
};
