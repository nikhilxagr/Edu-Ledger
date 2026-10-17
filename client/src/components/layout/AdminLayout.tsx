import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Home,
  UtensilsCrossed,
  Receipt,
  PieChart,
  FileCheck2,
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
import { PrototypeBanner } from '../ui/PrototypeBanner';
import { ToastContainer } from '../ui/ToastContainer';

export const AdminLayout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { currentUser, logout } = useAuth();
  const navigate = useNavigate();

  const navItems = [
    { label: 'Overview', href: '/admin', icon: <LayoutDashboard className="w-4 h-4" /> },
    { label: 'Hostel Fees', href: '/admin/hostel-fees', icon: <Home className="w-4 h-4" /> },
    { label: 'Mess & Dining', href: '/admin/mess', icon: <UtensilsCrossed className="w-4 h-4" /> },
    { label: 'Outside Expenses', href: '/admin/expenses', icon: <Receipt className="w-4 h-4" /> },
    { label: 'Monthly Budgets', href: '/admin/budgets', icon: <PieChart className="w-4 h-4" /> },
    { label: 'Reports & Publish', href: '/admin/reports', icon: <FileCheck2 className="w-4 h-4" /> },
    { label: 'User Admin', href: '/admin/users', icon: <Users className="w-4 h-4" /> },
    { label: 'Audit Logs', href: '/admin/audit-logs', icon: <History className="w-4 h-4" /> },
    { label: 'Settings', href: '/admin/settings', icon: <Settings className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      <PrototypeBanner />

      <div className="flex-1 flex overflow-hidden">
        {/* Desktop Sidebar */}
        <aside aria-label="Admin Sidebar" className="hidden lg:flex lg:flex-col w-64 border-r border-slate-800/80 bg-slate-900/60 backdrop-blur-md shrink-0">
          {/* Sidebar Header */}
          <div className="h-16 px-6 flex items-center justify-between border-b border-slate-800/80">
            <Link to="/admin" className="flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-extrabold text-base shadow-sm shadow-indigo-500/20">
                ₹
              </div>
              <div>
                <span className="font-extrabold text-sm text-slate-100 tracking-tight block">
                  Admin Portal
                </span>
                <span className="text-[10px] uppercase font-bold text-indigo-400 tracking-wider">
                  Super Admin
                </span>
              </div>
            </Link>
          </div>

          {/* Navigation Links */}
          <nav aria-label="Admin Navigation Links" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
            {navItems.map((item) => (
              <NavLink
                key={item.href}
                to={item.href}
                end={item.href === '/admin'}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2 rounded-xl text-xs font-semibold tracking-wide transition-all ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20 font-bold'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                  }`
                }
              >
                {item.icon}
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Sidebar Footer */}
          <div className="p-4 border-t border-slate-800/80 bg-slate-950/40">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-indigo-900/50 border border-indigo-700/50 flex items-center justify-center text-indigo-300 font-bold text-xs">
                  {currentUser?.fullName?.charAt(0) || 'A'}
                </div>
                <div className="truncate">
                  <div className="text-xs font-bold text-slate-200 truncate">
                    {currentUser?.fullName || 'Super Admin'}
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">
                    {currentUser?.email || 'admin@tracker.local'}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Link
                to="/dashboard"
                className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium border border-slate-700/60 transition"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Public View
              </Link>
              <button
                onClick={() => {
                  logout();
                  navigate('/login');
                }}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-950/40 hover:text-rose-400 text-slate-400 border border-slate-700/60 transition"
                title="Logout"
                aria-label="Logout"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </aside>

        {/* Mobile Sidebar Backdrop & Drawer */}
        {sidebarOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm"
              onClick={() => setSidebarOpen(false)}
            />
            <div className="relative w-64 max-w-xs bg-slate-900 border-r border-slate-800 p-4 flex flex-col z-10">
              <div className="flex items-center justify-between pb-4 mb-2 border-b border-slate-800">
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-extrabold text-base">
                    ₹
                  </div>
                  <span className="font-extrabold text-sm text-slate-100">
                    Admin Portal
                  </span>
                </div>
                <button
                  onClick={() => setSidebarOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800"
                  aria-label="Close sidebar navigation"
                >
                  <X className="w-5 h-5" />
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
                      `flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                        isActive
                          ? 'bg-indigo-600 text-white font-bold'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                      }`
                    }
                  >
                    {item.icon}
                    {item.label}
                  </NavLink>
                ))}
              </nav>

              <div className="pt-4 border-t border-slate-800 flex flex-col gap-2">
                <Link
                  to="/dashboard"
                  onClick={() => setSidebarOpen(false)}
                  className="flex items-center justify-center gap-2 py-2 rounded-lg bg-slate-800 text-slate-300 text-xs font-medium"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open Public Dashboard
                </Link>
                <button
                  onClick={() => {
                    logout();
                    navigate('/login');
                  }}
                  className="flex items-center justify-center gap-2 py-2 rounded-lg bg-rose-950/40 text-rose-300 text-xs font-medium border border-rose-800/40"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Logout
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Content Area with Top Navbar */}
        <div className="flex-1 flex flex-col overflow-y-auto">
          {/* Top Navbar */}
          <header className="h-16 border-b border-slate-800/80 bg-slate-950/70 backdrop-blur-md px-4 sm:px-6 lg:px-8 flex items-center justify-between sticky top-0 z-30">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-900 focus-ring"
                aria-label="Open sidebar"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="hidden sm:flex items-center gap-2 text-xs font-medium text-slate-400">
                <ShieldAlert className="w-4 h-4 text-indigo-400" />
                <span>Super Admin Session Active</span>
              </div>
            </div>

            {/* Global Context Month Selector */}
            <div className="flex items-center gap-3">
              <MonthSelector />
            </div>
          </header>

          {/* Main Nested Admin Content */}
          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
            <Outlet />
          </main>
        </div>
      </div>

      <ToastContainer />
    </div>
  );
};
