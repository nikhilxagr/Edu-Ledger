import React, { useState } from 'react';
import {
  ShieldAlert,
  Search,
} from 'lucide-react';
import { useDemoData } from '../../context/DemoDataContext';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { StatusBadge } from '../../components/ui/StatusBadge';

export const UserManagementPage: React.FC = () => {
  const { users, toggleUserStatus } = useDemoData();
  const [searchTerm, setSearchTerm] = useState('');

  const filteredUsers = users.filter(
    (u) =>
      u.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-8">
      <PageHeader
        title="User Administration & Roles"
        description="Inspect registered students, enforce role-based access control, and manage account statuses"
      />

      {/* Role Security Notice */}
      <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex items-start gap-3 text-xs text-slate-300">
        <ShieldAlert className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <strong className="text-slate-100 block">RBAC Enforcement Standard:</strong>
          <p className="text-slate-400 text-[11px] leading-relaxed">
            Registered students hold the <code>public_user</code> role and are strictly prohibited from mutating financial records or accessing administrative routes. The <code>super_admin</code> account cannot be self-registered and is seeded exclusively via secure CLI.
          </p>
        </div>
      </div>

      {/* Filter and Table Container */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="max-w-xs w-full">
            <Input
              placeholder="Filter by name or email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              leftAddon={<Search className="w-4 h-4" />}
            />
          </div>
          <span className="text-xs text-slate-400 font-mono">
            {filteredUsers.length} accounts registered
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/40 text-slate-400 uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4 font-semibold">User</th>
                <th className="py-3 px-4 font-semibold">Email</th>
                <th className="py-3 px-4 font-semibold">Role</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Last Login</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredUsers.map((user) => (
                <tr key={user.id} className="hover:bg-slate-800/30 transition">
                  <td className="py-3.5 px-4 font-bold text-slate-100">
                    {user.fullName}
                  </td>
                  <td className="py-3.5 px-4 text-slate-400 font-mono">
                    {user.email}
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                        user.role === 'super_admin'
                          ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
                          : 'bg-slate-800 text-slate-400 border border-slate-700/60'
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
                  <td className="py-3.5 px-4 text-slate-400 font-mono text-[11px]">
                    {user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString() : 'Never'}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    {user.role !== 'super_admin' ? (
                      <Button
                        variant={user.status === 'active' ? 'outline' : 'secondary'}
                        size="sm"
                        onClick={() => toggleUserStatus(user.id)}
                      >
                        {user.status === 'active' ? 'Suspend' : 'Activate'}
                      </Button>
                    ) : (
                      <span className="text-[10px] text-slate-500 italic">Protected</span>
                    )}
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
