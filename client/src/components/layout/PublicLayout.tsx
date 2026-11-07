import React, { useState, useRef, useEffect } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Menu,
  X,
  Shield,
  ShieldCheck,
  LogIn,
  LayoutDashboard,
  FileText,
  Home,
  CalendarDays,
  CreditCard,
  BedDouble,
  Receipt,
  KeyRound,
  LogOut,
  ChevronDown,
  GraduationCap,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ToastContainer } from '../ui/ToastContainer';
import { Button } from '../ui/Button';

export const PublicLayout: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loginDropdownOpen, setLoginDropdownOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);

  const { isAuthenticated, isAdmin, currentUser, logout } = useAuth();
  const navigate = useNavigate();

  const loginMenuRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (loginMenuRef.current && !loginMenuRef.current.contains(event.target as Node)) {
        setLoginDropdownOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const navLinks = [
    { label: 'Home', href: '/', icon: <Home className="w-4 h-4" strokeWidth={1.5} /> },
    { label: 'Meal Calendar', href: '/calendar', icon: <CalendarDays className="w-4 h-4" strokeWidth={1.5} /> },
    { label: 'Payments', href: '/payments', icon: <CreditCard className="w-4 h-4" strokeWidth={1.5} /> },
    { label: 'Dashboard', href: '/dashboard', icon: <LayoutDashboard className="w-4 h-4" strokeWidth={1.5} /> },
    { label: 'Reports', href: '/reports', icon: <FileText className="w-4 h-4" strokeWidth={1.5} /> },
  ];

  const memberLinks = isAuthenticated
    ? [
        { label: 'Room Fees', href: '/room-fees', icon: <BedDouble className="w-4 h-4" strokeWidth={1.5} /> },
        { label: 'Shared Expenses', href: '/expenses', icon: <Receipt className="w-4 h-4" strokeWidth={1.5} /> },
        { label: 'My Stay', href: '/my-stay', icon: <KeyRound className="w-4 h-4" strokeWidth={1.5} /> },
      ]
    : [];

  return (
    <div className="min-h-screen bg-[#f8fafc] text-neutral-900 flex flex-col font-sans selection:bg-neutral-900 selection:text-white">
      {/* Main Top Header - Clean Monochrome Light Navigation */}
      <header className="border-b border-neutral-200 bg-white/95 backdrop-blur-xl sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Brand Logo */}
          <Link to="/" className="flex items-center space-x-3 group">
            <div className="w-9 h-9 rounded-lg bg-neutral-900 text-white flex items-center justify-center font-semibold text-lg transition-transform duration-200 group-hover:scale-105">
              ₹
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-semibold text-neutral-900 tracking-tight">
                  Student Spend Tracker
                </span>
                <span className="hidden sm:inline-block px-1.5 py-0.5 rounded text-[10px] font-medium bg-neutral-100 text-neutral-600 border border-neutral-200">
                  INR
                </span>
              </div>
              <span className="text-[11px] text-neutral-500 block">
                Hostel Accommodation & Dining Finance
              </span>
            </div>
          </Link>

          {/* Desktop Nav Links */}
          <nav aria-label="Main Navigation" className="hidden lg:flex items-center space-x-1">
            {navLinks.map((link) => (
              <NavLink
                key={link.href}
                to={link.href}
                end={link.href === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors duration-150 ${
                    isActive
                      ? 'bg-neutral-900 text-white'
                      : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100'
                  }`
                }
              >
                {link.icon}
                {link.label}
              </NavLink>
            ))}
          </nav>

          {/* Action CTAs & Role-Based Login Module */}
          <div className="hidden md:flex items-center space-x-3">
            {isAuthenticated ? (
              /* Authenticated User Profile Menu */
              <div className="relative flex items-center gap-2.5" ref={userMenuRef}>
                {isAdmin && (
                  <Button
                    variant="primary"
                    size="sm"
                    iconLeft={<Shield className="w-4 h-4" strokeWidth={1.5} />}
                    onClick={() => navigate('/admin')}
                  >
                    Admin Console
                  </Button>
                )}

                <button
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-white hover:bg-neutral-50 border border-neutral-200 text-left transition-colors"
                  aria-expanded={userDropdownOpen}
                >
                  <div className="w-7 h-7 rounded-lg bg-neutral-900 text-white flex items-center justify-center font-medium text-xs">
                    {currentUser?.fullName?.charAt(0).toUpperCase() || (isAdmin ? 'A' : 'S')}
                  </div>
                  <div className="text-left">
                    <div className="text-xs font-medium text-neutral-900 leading-tight">
                      {currentUser?.fullName || (isAdmin ? 'Admin' : 'Member')}
                    </div>
                    <div className="flex items-center gap-1">
                      {isAdmin ? (
                        <span className="text-[10px] font-medium text-neutral-600 flex items-center gap-0.5">
                          <ShieldCheck className="w-2.5 h-2.5" strokeWidth={1.5} /> {currentUser?.role === 'super_admin' ? 'Super Admin' : 'Admin'}
                        </span>
                      ) : (
                        <span className="text-[10px] font-medium text-emerald-700 flex items-center gap-0.5">
                          <GraduationCap className="w-2.5 h-2.5" strokeWidth={1.5} /> {currentUser?.role === 'member' ? 'Member' : 'Student'}
                        </span>
                      )}
                    </div>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-neutral-500 ml-1" strokeWidth={1.5} />
                </button>

                {/* Profile Dropdown */}
                {userDropdownOpen && (
                  <div className="absolute right-0 top-full mt-2 w-56 rounded-xl bg-white border border-neutral-200 shadow-lg p-2 z-50">
                    <div className="px-3 py-2 border-b border-neutral-100 mb-1">
                      <div className="text-xs font-medium text-neutral-900 truncate">{currentUser?.fullName}</div>
                      <div className="text-[11px] text-neutral-500 truncate">{currentUser?.email}</div>
                    </div>
                    {isAdmin && (
                      <Link
                        to="/admin"
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-neutral-700 hover:text-neutral-900 hover:bg-neutral-100"
                      >
                        <Shield className="w-3.5 h-3.5 text-neutral-600" strokeWidth={1.5} />
                        Admin Dashboard
                      </Link>
                    )}
                    {memberLinks.map((mLink) => (
                      <Link
                        key={mLink.href}
                        to={mLink.href}
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-neutral-700 hover:text-neutral-900 hover:bg-neutral-100"
                      >
                        {mLink.icon}
                        {mLink.label}
                      </Link>
                    ))}
                    <Link
                      to="/dashboard"
                      onClick={() => setUserDropdownOpen(false)}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-neutral-700 hover:text-neutral-900 hover:bg-neutral-100"
                    >
                      <LayoutDashboard className="w-3.5 h-3.5 text-neutral-600" strokeWidth={1.5} />
                      Public Analytics
                    </Link>
                    <button
                      onClick={() => {
                        setUserDropdownOpen(false);
                        logout();
                        navigate('/');
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-rose-700 hover:bg-rose-50 text-left mt-1"
                    >
                      <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              /* Role-Based Login Gateway Buttons */
              <div className="flex items-center space-x-2">
                {/* Role-Based Login Dropdown */}
                <div className="relative" ref={loginMenuRef}>
                  <button
                    onClick={() => setLoginDropdownOpen(!loginDropdownOpen)}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-medium text-neutral-800 bg-white hover:bg-neutral-100 border border-neutral-200 transition-colors"
                  >
                    <LogIn className="w-4 h-4 text-neutral-700" strokeWidth={1.5} />
                    <span>Sign In</span>
                    <ChevronDown className="w-3.5 h-3.5 text-neutral-500" strokeWidth={1.5} />
                  </button>

                  {loginDropdownOpen && (
                    <div className="absolute right-0 top-full mt-2 w-72 rounded-2xl bg-white border border-neutral-200 shadow-lg p-3 z-50">
                      <div className="text-xs font-medium text-neutral-500 px-2 py-1 mb-1">
                        Select Login Role
                      </div>

                      {/* Student Portal Card */}
                      <Link
                        to="/login"
                        onClick={() => setLoginDropdownOpen(false)}
                        className="flex items-start gap-3 p-2.5 rounded-xl hover:bg-neutral-100 border border-transparent hover:border-neutral-200 transition-colors group"
                      >
                        <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                          <GraduationCap className="w-5 h-5" strokeWidth={1.5} />
                        </div>
                        <div className="flex-1">
                          <div className="text-xs font-semibold text-neutral-900 flex items-center justify-between">
                            Student Login
                            <ArrowRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" strokeWidth={1.5} />
                          </div>
                          <div className="text-[11px] text-neutral-600 leading-snug mt-0.5">
                            View published fee statements &amp; dining records
                          </div>
                        </div>
                      </Link>

                      <div className="my-1.5 border-t border-neutral-100" />

                      {/* Super Admin Card */}
                      <Link
                        to="/admin/login"
                        onClick={() => setLoginDropdownOpen(false)}
                        className="flex items-start gap-3 p-2.5 rounded-xl hover:bg-neutral-100 border border-transparent hover:border-neutral-200 transition-colors group"
                      >
                        <div className="w-9 h-9 rounded-xl bg-neutral-100 border border-neutral-200 text-neutral-800 flex items-center justify-center shrink-0">
                          <Shield className="w-5 h-5" strokeWidth={1.5} />
                        </div>
                        <div className="flex-1">
                          <div className="text-xs font-semibold text-neutral-900 flex items-center justify-between">
                            Super Admin Portal
                            <span className="text-[10px] px-1.5 py-0.5 rounded font-medium bg-neutral-100 text-neutral-700 border border-neutral-200">
                              Warden
                            </span>
                          </div>
                          <div className="text-[11px] text-neutral-600 leading-snug mt-0.5">
                            Manage fees, mess pricing &amp; audit logs
                          </div>
                        </div>
                      </Link>
                    </div>
                  )}
                </div>

                {/* Direct Super Admin Shortcut */}
                <Link to="/admin/login">
                  <Button
                    variant="outline"
                    size="sm"
                    iconLeft={<Shield className="w-3.5 h-3.5" />}
                  >
                    Admin Portal
                  </Button>
                </Link>

                {/* Sign Up Button for Students */}
                <Link to="/signup">
                  <Button
                    variant="primary"
                    size="sm"
                  >
                    Sign Up
                  </Button>
                </Link>
              </div>
            )}
          </div>

          {/* Mobile hamburger */}
          <div className="flex lg:hidden">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 focus-ring"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile dropdown menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-b border-neutral-200 bg-white px-4 pt-2 pb-5 space-y-3">
            <div className="space-y-1">
              {[...navLinks, ...memberLinks].map((link) => (
                <NavLink
                  key={link.href}
                  to={link.href}
                  end={link.href === '/'}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-neutral-900 text-white'
                        : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100'
                    }`
                  }
                >
                  {link.icon}
                  {link.label}
                </NavLink>
              ))}
            </div>

            <div className="pt-3 border-t border-slate-800/80 flex flex-col gap-2">
              {isAuthenticated ? (
                <>
                  <div className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-slate-200">{currentUser?.fullName}</div>
                      <div className="text-[10px] text-slate-400">{currentUser?.email}</div>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300">
                      {isAdmin ? 'Admin' : 'Student'}
                    </span>
                  </div>

                  {isAdmin && (
                    <Button
                      variant="primary"
                      size="sm"
                      fullWidth
                      iconLeft={<Shield className="w-4 h-4" />}
                      onClick={() => {
                        setMobileMenuOpen(false);
                        navigate('/admin');
                      }}
                    >
                      Admin Console
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    fullWidth
                    iconLeft={<LogOut className="w-4 h-4" />}
                    onClick={() => {
                      logout();
                      setMobileMenuOpen(false);
                      navigate('/');
                    }}
                  >
                    Logout
                  </Button>
                </>
              ) : (
                <>
                  <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-1">
                    Role-Based Access
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Link to="/login" onClick={() => setMobileMenuOpen(false)}>
                      <Button variant="outline" size="sm" fullWidth iconLeft={<GraduationCap className="w-4 h-4 text-emerald-400" />}>
                        Student Login
                      </Button>
                    </Link>
                    <Link to="/signup" onClick={() => setMobileMenuOpen(false)}>
                      <Button variant="secondary" size="sm" fullWidth>
                        Sign Up
                      </Button>
                    </Link>
                  </div>
                  <Link to="/admin/login" onClick={() => setMobileMenuOpen(false)}>
                    <Button
                      variant="primary"
                      size="sm"
                      fullWidth
                      iconLeft={<Shield className="w-4 h-4 text-white" />}
                      className="bg-indigo-600 hover:bg-indigo-500 font-semibold"
                    >
                      Super Admin Portal (Warden)
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Outlet */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200/90 bg-white/80 py-10 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center space-x-2">
            <span className="font-bold text-slate-800">Student Spend Tracker</span>
            <span>&bull;</span>
            <span>Indian Rupee (₹) Financial Standard</span>
            <span>&bull;</span>
            <span>Baseline Hostel Fee: ₹2,600/mo</span>
          </div>
          <div className="flex items-center space-x-4">
            <Link to="/dashboard" className="hover:text-slate-900 transition">Dashboard</Link>
            <Link to="/reports" className="hover:text-slate-900 transition">Published Audits</Link>
            <Link to="/admin/login" className="hover:text-slate-900 transition flex items-center gap-1 font-semibold">
              <Shield className="w-3.5 h-3.5 text-slate-900" /> Admin Portal
            </Link>
          </div>
        </div>
      </footer>

      <ToastContainer />
    </div>
  );
};
