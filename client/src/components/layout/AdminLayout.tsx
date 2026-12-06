import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate, Link } from 'react-router-dom';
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
  X,
  LogOut,
  ExternalLink,
  ShieldAlert,
  MoreHorizontal,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { MonthSelector } from '../ui/MonthSelector';
import { ToastContainer } from '../ui/ToastContainer';
import { BrandMark } from '../ui/BrandMark';

export const AdminLayout: React.FC = () => {
  const [moreOpen, setMoreOpen] = useState(false);
  const { currentUser, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setMoreOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!moreOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [moreOpen]);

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

  const primaryMobileTabs = [
    { label: 'Overview', href: '/admin', icon: <LayoutDashboard className="w-[18px] h-[18px]" strokeWidth={1.5} /> },
    { label: 'Mess', href: '/admin/mess', icon: <UtensilsCrossed className="w-[18px] h-[18px]" strokeWidth={1.5} /> },
    { label: 'Fees', href: '/admin/hostel-fees', icon: <Home className="w-[18px] h-[18px]" strokeWidth={1.5} /> },
    { label: 'Expenses', href: '/admin/expenses', icon: <Receipt className="w-[18px] h-[18px]" strokeWidth={1.5} /> },
  ];

  const secondaryMobileLinks = navItems.slice(4);

  return (
    <div className="min-h-dvh lg:h-dvh lg:overflow-hidden bg-[#fafafa] text-neutral-900 flex flex-col font-sans">
      <div className="flex-1 flex min-h-0 lg:overflow-hidden">
        {/* Desktop Sidebar (Static Viewport Height) */}
        <aside aria-label="Admin Sidebar" className="hidden lg:flex lg:flex-col w-64 h-full border-r border-neutral-200 bg-white shrink-0">
          {/* Sidebar Header */}
          <div className="h-16 px-6 flex items-center justify-between border-b border-neutral-200 shrink-0">
            <Link to="/admin" className="flex items-center space-x-2.5">
              <BrandMark size="sm" />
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
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 rounded-full bg-neutral-200 text-neutral-900 flex items-center justify-center font-semibold text-xs shrink-0">
                  {currentUser?.fullName?.charAt(0) || 'A'}
                </div>
                <div className="truncate">
                  <div className="text-xs font-medium text-neutral-900 truncate">
                    {currentUser?.fullName || 'Super Admin'}
                  </div>
                  <div className="text-[10px] text-neutral-500 truncate">
                    {currentUser?.email || 'Verified session'}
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
                type="button"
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

        {/* Content Area with Static Top Navbar & Independent Scrollable Main */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          {/* Top Navbar (Sticky on Mobile, Static on Desktop) */}
          <header className="sticky top-0 lg:static h-14 sm:h-16 shrink-0 border-b border-neutral-200/90 bg-white/95 backdrop-blur-md shadow-[0_1px_3px_rgba(0,0,0,0.03)] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-2 z-30">
            <div className="flex items-center gap-2.5 min-w-0">
              <Link to="/admin" className="flex lg:hidden items-center gap-2 min-w-0">
                <BrandMark size="sm" />
                <div className="min-w-0">
                  <span className="text-sm font-semibold text-neutral-900 block leading-tight truncate">
                    Edu Ledger
                  </span>
                  <span className="text-[10px] text-neutral-500 block leading-tight truncate">
                    Admin Console
                  </span>
                </div>
              </Link>

              <div className="hidden lg:flex items-center gap-2 text-xs font-medium text-neutral-600">
                <ShieldAlert className="w-4 h-4 text-neutral-800" strokeWidth={1.5} />
                <span>Super Admin session active</span>
              </div>
            </div>

            {/* Global Context Controls */}
            <div className="flex items-center gap-2 shrink-0">
              <MonthSelector />
            </div>
          </header>

          {/* Scrollable Main Nested Admin Content */}
          <main className="flex-1 min-h-0 pb-24 lg:pb-0 lg:overflow-y-auto scroll-smooth">
            <div className="p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
              <Outlet />
            </div>
          </main>

          {/* Always-Visible Fixed Mobile Bottom Tab Bar */}
          <nav
            aria-label="Mobile Admin Bottom Navigation"
            className="lg:hidden fixed bottom-0 inset-x-0 border-t border-neutral-200/90 bg-white/95 backdrop-blur-md shadow-[0_-4px_16px_rgba(0,0,0,0.05)] px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] z-40"
          >
            <div className="grid grid-cols-5 gap-1">
              {primaryMobileTabs.map((tab) => (
                <NavLink
                  key={tab.href}
                  to={tab.href}
                  end={tab.href === '/admin'}
                  className={({ isActive }) =>
                    `flex flex-col items-center justify-center gap-0.5 py-2 px-1 rounded-xl text-[11px] font-medium whitespace-nowrap active:scale-95 transition-[background-color,color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      isActive
                        ? 'text-neutral-900 font-semibold bg-neutral-100'
                        : 'text-neutral-500 hover:text-neutral-900'
                    }`
                  }
                >
                  {tab.icon}
                  <span className="truncate">{tab.label}</span>
                </NavLink>
              ))}

              <button
                type="button"
                onClick={() => setMoreOpen(true)}
                aria-expanded={moreOpen}
                className={`flex flex-col items-center justify-center gap-0.5 py-2 px-1 rounded-xl text-[11px] font-medium whitespace-nowrap active:scale-95 transition-[background-color,color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  moreOpen ? 'text-neutral-900 font-semibold bg-neutral-100' : 'text-neutral-500 hover:text-neutral-900'
                }`}
              >
                <MoreHorizontal className="w-[18px] h-[18px]" strokeWidth={1.5} />
                <span>More</span>
              </button>
            </div>
          </nav>
        </div>
      </div>

      {/* Smooth Slide-Up "More" Admin Sheet on Mobile */}
      <div
        aria-hidden={!moreOpen}
        className={`fixed inset-0 z-50 lg:hidden flex items-end ${
          moreOpen ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
      >
        <div
          onClick={() => setMoreOpen(false)}
          className={`fixed inset-0 bg-neutral-950/35 transition-opacity duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            moreOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
        />
        <div
          className={`relative w-full bg-white border-t border-neutral-200 rounded-t-2xl p-4 pb-6 z-10 shadow-xl will-change-transform transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            moreOpen ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-95'
          }`}
        >
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-neutral-200">
            <div>
              <div className="text-sm font-semibold text-neutral-900">Admin Sections</div>
              <div className="text-[11px] text-neutral-500">{currentUser?.email || 'Super Admin'}</div>
            </div>
            <button
              type="button"
              onClick={() => setMoreOpen(false)}
              className="p-1.5 rounded-lg text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100"
              aria-label="Close admin menu"
            >
              <X className="w-5 h-5" strokeWidth={1.5} />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 max-h-72 overflow-y-auto">
            {secondaryMobileLinks.map((item) => (
              <NavLink
                key={item.href}
                to={item.href}
                onClick={() => setMoreOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-neutral-900 border-neutral-900 text-white'
                      : 'bg-neutral-50 border-neutral-200 text-neutral-800 hover:bg-neutral-100'
                  }`
                }
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </NavLink>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-neutral-200">
            <Link
              to="/dashboard"
              onClick={() => setMoreOpen(false)}
              className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-medium transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
              Public View
            </Link>
            <button
              type="button"
              onClick={() => {
                logout();
                setMoreOpen(false);
                navigate('/');
              }}
              className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-medium transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
              Logout
            </button>
          </div>
        </div>
      </div>

      <ToastContainer />
    </div>
  );
};
