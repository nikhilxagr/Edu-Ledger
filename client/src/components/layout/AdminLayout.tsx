import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Home,
  UtensilsCrossed,
  Receipt,
  PieChart,
  FileCheck2,
  KeyRound,
  Users,
  History,
  Settings,
  Menu,
  X,
  LogOut,
  ExternalLink,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { MonthSelector } from '../ui/MonthSelector';
import { ToastContainer } from '../ui/ToastContainer';

export const AdminLayout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { currentUser, logout } = useAuth();
  const navigate = useNavigate();

  const navItems = [
    { label: 'Overview', href: '/admin', icon: <LayoutDashboard className="w-4 h-4 shrink-0" strokeWidth={1.5} /> },
    { label: 'Hostel Fees', href: '/admin/hostel-fees', icon: <Home className="w-4 h-4 shrink-0" strokeWidth={1.5} /> },
    { label: 'Mess & Dining', href: '/admin/mess', icon: <UtensilsCrossed className="w-4 h-4 shrink-0" strokeWidth={1.5} /> },
    { label: 'Outside Expenses', href: '/admin/expenses', icon: <Receipt className="w-4 h-4 shrink-0" strokeWidth={1.5} /> },
    { label: 'Stays & Deposits', href: '/admin/stays', icon: <KeyRound className="w-4 h-4 shrink-0" strokeWidth={1.5} /> },
    { label: 'Monthly Budgets', href: '/admin/budgets', icon: <PieChart className="w-4 h-4 shrink-0" strokeWidth={1.5} /> },
    { label: 'Reports & Publish', href: '/admin/reports', icon: <FileCheck2 className="w-4 h-4 shrink-0" strokeWidth={1.5} /> },
    { label: 'User Admin', href: '/admin/users', icon: <Users className="w-4 h-4 shrink-0" strokeWidth={1.5} /> },
    { label: 'Audit Logs', href: '/admin/audit-logs', icon: <History className="w-4 h-4 shrink-0" strokeWidth={1.5} /> },
    { label: 'Settings', href: '/admin/settings', icon: <Settings className="w-4 h-4 shrink-0" strokeWidth={1.5} /> },
  ];

  return (
    <div className="h-screen overflow-hidden bg-[#fafafa] text-neutral-900 flex flex-col font-sans">
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Desktop Sidebar (Static Viewport Height) */}
        <aside aria-label="Admin Sidebar" className="hidden lg:flex lg:flex-col w-64 h-full border-r border-neutral-200 bg-white shrink-0">
          {/* Sidebar Header */}
          <div className="h-16 px-6 flex items-center justify-between border-b border-neutral-200 shrink-0">
            <Link to="/admin" className="flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-xl bg-neutral-900 flex items-center justify-center text-white font-semibold text-base shrink-0">
                ₹
              </div>
              <div>
                <span className="font-semibold text-sm text-neutral-900 tracking-tight block">
                  Edu Ledger
                </span>
                <span className="text-[10px] font-medium text-neutral-500">
                  Admin Console
                </span>
              </div>
            </Link>
          </div>

          {/* Navigation Links */}
          <nav aria-label="Admin Navigation Links" className="flex-1 px-3 py-3 space-y-1 overflow-y-auto min-h-0">
            {navItems.map((item) => (
              <NavLink
                key={item.href}
                to={item.href}
                end={item.href === '/admin'}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2 rounded-xl text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-neutral-900 text-white font-semibold'
                      : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100'
                  }`
                }
              >
                {item.icon}
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Sidebar Footer */}
          <div className="p-4 border-t border-neutral-200 bg-neutral-50 shrink-0">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-neutral-200 text-neutral-900 flex items-center justify-center font-semibold text-xs">
                  {currentUser?.fullName?.charAt(0) || 'A'}
                </div>
                <div className="truncate">
                  <div className="text-xs font-medium text-neutral-900 truncate">
                    {currentUser?.fullName || 'Super Admin'}
                  </div>
                  <div className="text-[10px] text-neutral-500 truncate">
                    {currentUser?.email || 'nikhilagrahari.admin@gmail.com'}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Link
                to="/dashboard"
                className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg bg-white hover:bg-neutral-100 text-neutral-700 hover:text-neutral-900 text-xs font-medium border border-neutral-200 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
                Public View
              </Link>
              <button
                onClick={() => {
                  logout();
                  navigate('/');
                }}
                className="p-1.5 rounded-lg bg-white hover:bg-rose-50 text-neutral-500 hover:text-rose-600 border border-neutral-200 transition-colors"
                title="Logout"
                aria-label="Logout"
              >
                <LogOut className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
          </div>
        </aside>

        {/* Mobile Sidebar Backdrop & Drawer */}
        {sidebarOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-black/40 backdrop-blur-xs"
              onClick={() => setSidebarOpen(false)}
            />
            <div className="relative w-64 max-w-xs bg-white border-r border-neutral-200 p-4 flex flex-col z-10 shadow-xl">
              <div className="flex items-center justify-between pb-4 mb-2 border-b border-neutral-200">
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 rounded-lg bg-neutral-900 flex items-center justify-center text-white font-semibold text-base">
                    ₹
                  </div>
                  <span className="font-semibold text-sm text-neutral-900">
                    Admin Portal
                  </span>
                </div>
                <button
                  onClick={() => setSidebarOpen(false)}
                  className="p-1.5 rounded-lg text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100"
                  aria-label="Close sidebar navigation"
                >
                  <X className="w-5 h-5" strokeWidth={1.5} />
                </button>
              </div>

              <nav aria-label="Mobile Admin Navigation Links" className="flex-1 space-y-1 overflow-y-auto">
                {navItems.map((item) => (
                  <NavLink
                    key={item.href}
                    to={item.href}
                    end={item.href === '/admin'}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                        isActive
                          ? 'bg-neutral-900 text-white font-semibold'
                          : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100'
                      }`
                    }
                  >
                    {item.icon}
                    {item.label}
                  </NavLink>
                ))}
              </nav>

              <div className="pt-4 border-t border-neutral-200 flex flex-col gap-2">
                <Link
                  to="/dashboard"
                  onClick={() => setSidebarOpen(false)}
                  className="flex items-center justify-center gap-2 py-2 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-medium"
                >
                  <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
                  Open Public Dashboard
                </Link>
                <button
                  onClick={() => {
                    logout();
                    navigate('/');
                  }}
                  className="flex items-center justify-center gap-2 py-2 rounded-lg bg-rose-50 text-rose-700 text-xs font-medium border border-rose-200"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Logout
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Content Area with Static Top Navbar & Independent Scrollable Main */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          {/* Static Top Navbar */}
          <header className="h-16 shrink-0 border-b border-neutral-200 bg-white px-4 sm:px-6 lg:px-8 flex items-center justify-between z-30">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 rounded-lg text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 focus-ring"
                aria-label="Open sidebar"
              >
                <Menu className="w-5 h-5" strokeWidth={1.5} />
              </button>
              <div className="hidden sm:flex items-center gap-2 text-xs font-medium text-neutral-600">
                <ShieldAlert className="w-4 h-4 text-neutral-800" strokeWidth={1.5} />
                <span>Super Admin session active</span>
              </div>
            </div>

            {/* Global Context Controls */}
            <div className="flex items-center gap-3">
              <MonthSelector />
            </div>
          </header>

          {/* Scrollable Main Nested Admin Content */}
          <main className="flex-1 overflow-y-auto min-h-0">
            <div className="p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
              <Outlet />
            </div>
          </main>
        </div>
      </div>

      <ToastContainer />
    </div>
  );
};
