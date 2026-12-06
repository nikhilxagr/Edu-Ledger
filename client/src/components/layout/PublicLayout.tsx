import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  X,
  Shield,
  ShieldCheck,
  LayoutDashboard,
  FileText,
  Home,
  CalendarDays,
  CreditCard,
  BedDouble,
  Receipt,
  KeyRound,
  LogOut,
  UtensilsCrossed,
  Wallet,
  MoreHorizontal,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ToastContainer } from '../ui/ToastContainer';
import { Button } from '../ui/Button';
import { BrandMark } from '../ui/BrandMark';

export const PublicLayout: React.FC = () => {
  const [moreOpen, setMoreOpen] = useState(false);
  const { isAuthenticated, isAdmin, currentUser, logout } = useAuth();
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

  const navLinks = [
    { label: 'Home', href: '/', icon: <Home className="w-4 h-4 shrink-0" strokeWidth={1.5} /> },
    { label: 'Meal Calendar', href: '/calendar', icon: <CalendarDays className="w-4 h-4 shrink-0" strokeWidth={1.5} /> },
    { label: 'Dashboard', href: '/dashboard', icon: <LayoutDashboard className="w-4 h-4 shrink-0" strokeWidth={1.5} /> },
    ...(isAdmin
      ? [
          { label: 'Payments', href: '/payments', icon: <CreditCard className="w-4 h-4 shrink-0" strokeWidth={1.5} /> },
          { label: 'Reports', href: '/reports', icon: <FileText className="w-4 h-4 shrink-0" strokeWidth={1.5} /> },
        ]
      : []),
  ];

  const adminQuickLinks = isAdmin
    ? [
        { label: 'Admin Console', href: '/admin', icon: <Shield className="w-4 h-4 shrink-0" strokeWidth={1.5} /> },
        { label: 'Hostel Fees', href: '/admin/hostel-fees', icon: <Wallet className="w-4 h-4 shrink-0" strokeWidth={1.5} /> },
        { label: 'Mess & Dining', href: '/admin/mess', icon: <UtensilsCrossed className="w-4 h-4 shrink-0" strokeWidth={1.5} /> },
        { label: 'Outside Expenses', href: '/admin/expenses', icon: <Receipt className="w-4 h-4 shrink-0" strokeWidth={1.5} /> },
        { label: 'Room Fees', href: '/room-fees', icon: <BedDouble className="w-4 h-4 shrink-0" strokeWidth={1.5} /> },
        { label: 'Shared Expenses', href: '/expenses', icon: <Receipt className="w-4 h-4 shrink-0" strokeWidth={1.5} /> },
        { label: 'My Stay', href: '/my-stay', icon: <KeyRound className="w-4 h-4 shrink-0" strokeWidth={1.5} /> },
      ]
    : [];

  const mobileTabs = isAdmin
    ? [
        { label: 'Home', href: '/', icon: <Home className="w-[18px] h-[18px]" strokeWidth={1.5} /> },
        { label: 'Calendar', href: '/calendar', icon: <CalendarDays className="w-[18px] h-[18px]" strokeWidth={1.5} /> },
        { label: 'Overview', href: '/dashboard', icon: <LayoutDashboard className="w-[18px] h-[18px]" strokeWidth={1.5} /> },
        { label: 'Reports', href: '/reports', icon: <FileText className="w-[18px] h-[18px]" strokeWidth={1.5} /> },
      ]
    : [
        { label: 'Home', href: '/', icon: <Home className="w-[18px] h-[18px]" strokeWidth={1.5} /> },
        { label: 'Calendar', href: '/calendar', icon: <CalendarDays className="w-[18px] h-[18px]" strokeWidth={1.5} /> },
        { label: 'Overview', href: '/dashboard', icon: <LayoutDashboard className="w-[18px] h-[18px]" strokeWidth={1.5} /> },
        { label: 'Day-Wise', href: '/dashboard#day-wise', icon: <UtensilsCrossed className="w-[18px] h-[18px]" strokeWidth={1.5} /> },
        { label: 'Outside', href: '/dashboard#outside', icon: <Receipt className="w-[18px] h-[18px]" strokeWidth={1.5} /> },
      ];

  const activeTitle =
    [...navLinks, ...adminQuickLinks].find((item) =>
      item.href === '/' ? location.pathname === '/' : location.pathname.startsWith(item.href)
    )?.label || 'Edu Ledger';

  const renderSidebarNav = () => (
    <div className="space-y-5">
      <div>
        <div className="px-3 mb-1.5 text-[11px] font-medium text-neutral-400">
          Overview
        </div>
        <div className="space-y-1">
          {navLinks.map((link) => (
            <NavLink
              key={link.href}
              to={link.href}
              end={link.href === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-neutral-900 text-white font-semibold'
                    : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100'
                }`
              }
            >
              {link.icon}
              <span>{link.label}</span>
            </NavLink>
          ))}
        </div>
      </div>

      {isAdmin && adminQuickLinks.length > 0 && (
        <div>
          <div className="px-3 mb-1.5 text-[11px] font-medium text-neutral-400">
            Admin Console
          </div>
          <div className="space-y-1">
            {adminQuickLinks.map((link) => (
              <NavLink
                key={link.href}
                to={link.href}
                end={link.href === '/admin'}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-neutral-900 text-white font-semibold'
                      : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100'
                  }`
                }
              >
                {link.icon}
                <span>{link.label}</span>
              </NavLink>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  const renderSidebarFooter = () => (
    <div className="p-4 border-t border-neutral-200 bg-neutral-50 shrink-0 space-y-3">
      {isAuthenticated ? (
        <>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-neutral-900 text-white flex items-center justify-center font-semibold text-xs shrink-0">
              {currentUser?.fullName?.charAt(0).toUpperCase() || 'A'}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-neutral-900 truncate">
                {currentUser?.fullName || 'Super Admin'}
              </div>
              <div className="text-[10px] text-neutral-500 truncate">
                {currentUser?.email || 'Signed in'}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isAdmin && (
              <Button
                variant="primary"
                size="sm"
                fullWidth
                iconLeft={<Shield className="w-3.5 h-3.5" strokeWidth={1.5} />}
                onClick={() => navigate('/admin')}
              >
                Admin Console
              </Button>
            )}
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/');
              }}
              className="p-2 rounded-lg bg-white hover:bg-rose-50 text-neutral-500 hover:text-rose-700 border border-neutral-200 transition-colors shrink-0"
              title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOut className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>
        </>
      ) : (
        <div className="space-y-2.5">
          <div className="text-[11px] text-neutral-500 leading-snug">
            Read-only User View · Day-wise and monthly totals
          </div>
          <Link to="/admin/login" className="block">
            <Button
              variant="primary"
              size="sm"
              fullWidth
              iconLeft={<Shield className="w-3.5 h-3.5" strokeWidth={1.5} />}
            >
              Admin Login
            </Button>
          </Link>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-dvh lg:h-dvh lg:overflow-hidden bg-[#fafafa] text-neutral-900 flex flex-col font-sans selection:bg-neutral-900 selection:text-white">
      <div className="flex-1 flex min-h-0 lg:overflow-hidden">
        {/* Static Desktop Left Side Panel */}
        <aside
          aria-label="Primary Sidebar"
          className="hidden lg:flex lg:flex-col w-64 h-full border-r border-neutral-200 bg-white shrink-0"
        >
          <div className="h-16 px-5 flex items-center border-b border-neutral-200 shrink-0">
            <Link to="/" className="flex items-center gap-3">
              <BrandMark size="sm" />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-sm text-neutral-900 tracking-tight truncate">
                    Edu Ledger
                  </span>
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-medium bg-neutral-100 text-neutral-600 border border-neutral-200">
                    INR
                  </span>
                </div>
                <span className="text-[10px] text-neutral-500 block truncate">
                  Hostel &amp; Dining Finance
                </span>
              </div>
            </Link>
          </div>

          <nav aria-label="Main Navigation" className="flex-1 px-3 py-4 overflow-y-auto min-h-0">
            {renderSidebarNav()}
          </nav>

          {renderSidebarFooter()}
        </aside>

        {/* Right Side: Clean Static Header + Scrollable Content + Mobile Bottom Tab Bar */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          <header className="sticky top-0 lg:static h-14 shrink-0 border-b border-neutral-200/90 bg-white/95 backdrop-blur-md shadow-[0_1px_3px_rgba(0,0,0,0.03)] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-2 z-30">
            <div className="flex items-center gap-2.5 min-w-0">
              {/* Mobile Clean Brand (No Hamburger) */}
              <Link to="/" className="flex lg:hidden items-center gap-2.5 min-w-0">
                <BrandMark size="sm" />
                <div className="min-w-0">
                  <span className="text-sm font-semibold text-neutral-900 block leading-tight truncate">
                    Edu Ledger
                  </span>
                  <span className="text-[10px] text-neutral-500 block leading-tight truncate">
                    Hostel &amp; Dining · INR
                  </span>
                </div>
              </Link>

              {/* Desktop Context Trail */}
              <div className="hidden lg:flex items-center gap-2 text-xs text-neutral-600">
                <span className="font-medium text-neutral-900">{activeTitle}</span>
                <span className="text-neutral-300">/</span>
                {isAdmin ? (
                  <span className="inline-flex items-center gap-1 text-neutral-700 font-medium">
                    <ShieldCheck className="w-3.5 h-3.5 text-neutral-700" strokeWidth={1.5} />
                    Admin session active
                  </span>
                ) : (
                  <span className="text-neutral-500">User view (read-only)</span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {isAdmin ? (
                <Button
                  variant="primary"
                  size="sm"
                  iconLeft={<Shield className="w-3.5 h-3.5" strokeWidth={1.5} />}
                  onClick={() => navigate('/admin')}
                >
                  Admin Console
                </Button>
              ) : (
                <Link to="/admin/login">
                  <Button
                    variant="outline"
                    size="sm"
                    iconLeft={<Shield className="w-3.5 h-3.5" strokeWidth={1.5} />}
                  >
                    Admin Login
                  </Button>
                </Link>
              )}
            </div>
          </header>

          <main className="flex-1 min-h-0 pb-24 lg:pb-0 lg:overflow-y-auto flex flex-col scroll-smooth">
            <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
              <Outlet />
            </div>

            <footer className="border-t border-neutral-200 bg-white py-5 px-4 sm:px-6 lg:px-8 text-xs text-neutral-500 mt-auto">
              <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-neutral-900">Edu Ledger</span>
                  <span>·</span>
                  <span>INR (₹)</span>
                  {isAdmin && (
                    <>
                      <span>·</span>
                      <span>Hostel baseline ₹2,600/mo</span>
                    </>
                  )}
                </div>
                <div className="flex items-center gap-4">
                  <Link to="/dashboard" className="hover:text-neutral-900 transition-colors">
                    Overview
                  </Link>
                  <Link to="/calendar" className="hover:text-neutral-900 transition-colors">
                    Meal Calendar
                  </Link>
                  {isAdmin && (
                    <Link to="/reports" className="hover:text-neutral-900 transition-colors">
                      Reports
                    </Link>
                  )}
                  <Link to="/admin/login" className="hover:text-neutral-900 transition-colors font-medium text-neutral-700">
                    Admin Login
                  </Link>
                </div>
              </div>
            </footer>
          </main>

          {/* Always-Visible Fixed Mobile Bottom Navigation Bar */}
          <nav
            aria-label="Mobile Bottom Navigation"
            className="lg:hidden fixed bottom-0 inset-x-0 border-t border-neutral-200/90 bg-white/95 backdrop-blur-md shadow-[0_-4px_16px_rgba(0,0,0,0.05)] px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] z-40"
          >
            <div className="grid grid-cols-5 gap-1">
              {mobileTabs.map((tab) => {
                const isHashTab = tab.href.includes('#');
                const [tabPath, tabHash] = tab.href.split('#');
                const customActive = isHashTab
                  ? location.pathname === tabPath && location.hash === `#${tabHash}`
                  : tab.href === '/dashboard'
                  ? location.pathname === '/dashboard' && !location.hash
                  : tab.href === '/'
                  ? location.pathname === '/'
                  : location.pathname.startsWith(tab.href);

                return (
                  <Link
                    key={tab.href}
                    to={tab.href}
                    className={`flex flex-col items-center justify-center gap-0.5 py-2 px-1 rounded-xl text-[11px] font-medium whitespace-nowrap active:scale-95 transition-[background-color,color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      customActive
                        ? 'text-neutral-900 font-semibold bg-neutral-100'
                        : 'text-neutral-500 hover:text-neutral-900'
                    }`}
                  >
                    {tab.icon}
                    <span className="truncate">{tab.label}</span>
                  </Link>
                );
              })}

              {isAdmin && (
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
              )}
            </div>
          </nav>
        </div>
      </div>

      {/* Smooth Slide-Up Quick Actions Sheet for Admin "More" Tab on Mobile */}
      {isAdmin && (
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
                <div className="text-sm font-semibold text-neutral-900">Quick Navigation</div>
                <div className="text-[11px] text-neutral-500">{currentUser?.email || 'Admin Console'}</div>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="p-1.5 rounded-lg text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100"
                aria-label="Close quick menu"
              >
                <X className="w-5 h-5" strokeWidth={1.5} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 max-h-72 overflow-y-auto">
              <Link
                to="/payments"
                onClick={() => setMoreOpen(false)}
                className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-neutral-50 border border-neutral-200 text-xs font-medium text-neutral-800 hover:bg-neutral-100"
              >
                <CreditCard className="w-4 h-4 text-neutral-700" strokeWidth={1.5} />
                Payments
              </Link>
              {adminQuickLinks.map((item) => (
                <Link
                  key={item.href}
                  to={item.href}
                  onClick={() => setMoreOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-neutral-50 border border-neutral-200 text-xs font-medium text-neutral-800 hover:bg-neutral-100"
                >
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </Link>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                logout();
                setMoreOpen(false);
                navigate('/');
              }}
              className="mt-3 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-medium transition-colors"
            >
              <LogOut className="w-4 h-4" strokeWidth={1.5} />
              Sign Out
            </button>
          </div>
        </div>
      )}

      <ToastContainer />
    </div>
  );
};
