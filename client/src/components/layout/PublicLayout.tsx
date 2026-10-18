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
    { label: 'Home', href: '/', icon: <Home className="w-4 h-4" /> },
    { label: 'Public Dashboard', href: '/dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { label: 'Published Reports', href: '/reports', icon: <FileText className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-indigo-600 selection:text-white">
      {/* Main Top Header - Glassmorphism Navigation */}
      <header className="border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-xl sticky top-0 z-40 transition-all">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Brand Logo */}
          <Link to="/" className="flex items-center space-x-3 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 via-indigo-600 to-indigo-700 flex items-center justify-center text-white font-extrabold text-xl shadow-lg shadow-indigo-500/25 group-hover:scale-105 group-hover:shadow-indigo-500/40 transition-all duration-200">
              ₹
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold text-slate-100 tracking-tight group-hover:text-white transition">
                  Student Spend Tracker
                </span>
                <span className="hidden sm:inline-block px-1.5 py-0.5 rounded text-[9px] font-bold bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 uppercase tracking-wider">
                  INR Only
                </span>
              </div>
              <span className="text-[11px] font-semibold text-indigo-400/90 tracking-wide block">
                Hostel Accommodation & Dining Finance
              </span>
            </div>
          </Link>

          {/* Desktop Nav Links */}
          <nav aria-label="Main Navigation" className="hidden md:flex items-center space-x-1">
            {navLinks.map((link) => (
              <NavLink
                key={link.href}
                to={link.href}
                end={link.href === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-sm font-medium transition duration-150 ${
                    isActive
                      ? 'bg-slate-900 text-indigo-400 font-semibold border border-slate-800 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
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
                    iconLeft={<Shield className="w-4 h-4" />}
                    onClick={() => navigate('/admin')}
                    className="shadow-md shadow-indigo-600/20"
                  >
                    Admin Console
                  </Button>
                )}

                <button
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800/80 border border-slate-800 text-left transition focus-ring"
                  aria-expanded={userDropdownOpen}
                >
                  <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-indigo-600 to-violet-500 text-white flex items-center justify-center font-bold text-xs shadow-inner">
                    {currentUser?.fullName?.charAt(0).toUpperCase() || (isAdmin ? 'A' : 'S')}
                  </div>
                  <div className="text-left">
                    <div className="text-xs font-bold text-slate-200 leading-tight">
                      {currentUser?.fullName || (isAdmin ? 'Super Admin' : 'Student')}
                    </div>
                    <div className="flex items-center gap-1">
                      {isAdmin ? (
                        <span className="text-[10px] font-bold text-indigo-400 flex items-center gap-0.5">
                          <ShieldCheck className="w-2.5 h-2.5" /> Super Admin
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold text-emerald-400 flex items-center gap-0.5">
                          <GraduationCap className="w-2.5 h-2.5" /> Student
                        </span>
                      )}
                    </div>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 ml-1" />
                </button>

                {/* Profile Dropdown */}
                {userDropdownOpen && (
                  <div className="absolute right-0 top-full mt-2 w-56 rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-100">
                    <div className="px-3 py-2 border-b border-slate-800/80 mb-1">
                      <div className="text-xs font-bold text-slate-200 truncate">{currentUser?.fullName}</div>
                      <div className="text-[11px] text-slate-400 truncate">{currentUser?.email}</div>
                    </div>
                    {isAdmin && (
                      <Link
                        to="/admin"
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-slate-300 hover:text-indigo-400 hover:bg-slate-800 transition"
                      >
                        <Shield className="w-3.5 h-3.5 text-indigo-400" />
                        Admin Dashboard
                      </Link>
                    )}
                    <Link
                      to="/dashboard"
                      onClick={() => setUserDropdownOpen(false)}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-slate-300 hover:text-slate-100 hover:bg-slate-800 transition"
                    >
                      <LayoutDashboard className="w-3.5 h-3.5 text-slate-400" />
                      Public Analytics
                    </Link>
                    <button
                      onClick={() => {
                        setUserDropdownOpen(false);
                        logout();
                        navigate('/');
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-rose-400 hover:bg-rose-950/30 transition text-left mt-1"
                    >
                      <LogOut className="w-3.5 h-3.5" />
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
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-semibold text-slate-200 bg-slate-900 hover:bg-slate-800 border border-slate-700/80 hover:border-slate-600 transition shadow-sm"
                  >
                    <LogIn className="w-4 h-4 text-indigo-400" />
                    <span>Sign In</span>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                  </button>

                  {loginDropdownOpen && (
                    <div className="absolute right-0 top-full mt-2 w-72 rounded-2xl bg-slate-900/95 border border-slate-800 shadow-2xl p-3 z-50 backdrop-blur-md animate-in fade-in zoom-in-95 duration-100">
                      <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-2 py-1 mb-1">
                        Select Login Role
                      </div>

                      {/* Student Portal Card */}
                      <Link
                        to="/login"
                        onClick={() => setLoginDropdownOpen(false)}
                        className="flex items-start gap-3 p-2.5 rounded-xl hover:bg-slate-800/80 border border-transparent hover:border-slate-700/60 transition group"
                      >
                        <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition">
                          <GraduationCap className="w-5 h-5" />
                        </div>
                        <div className="flex-1">
                          <div className="text-xs font-bold text-slate-100 group-hover:text-emerald-400 transition flex items-center justify-between">
                            Student Login
                            <ArrowRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition" />
                          </div>
                          <div className="text-[11px] text-slate-400 leading-snug mt-0.5">
                            View published fee statements & dining records
                          </div>
                        </div>
                      </Link>

                      <div className="my-1.5 border-t border-slate-800/80" />

                      {/* Super Admin Card */}
                      <Link
                        to="/admin/login"
                        onClick={() => setLoginDropdownOpen(false)}
                        className="flex items-start gap-3 p-2.5 rounded-xl hover:bg-indigo-950/40 border border-transparent hover:border-indigo-500/30 transition group"
                      >
                        <div className="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition">
                          <Shield className="w-5 h-5" />
                        </div>
                        <div className="flex-1">
                          <div className="text-xs font-bold text-slate-100 group-hover:text-indigo-400 transition flex items-center justify-between">
                            Super Admin Portal
                            <span className="text-[9px] px-1.5 py-0.2 rounded font-extrabold bg-indigo-500/20 text-indigo-300">
                              Warden
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 leading-snug mt-0.5">
                            Manage fees, mess pricing & audit logs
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
                    iconLeft={<Shield className="w-3.5 h-3.5 text-indigo-400" />}
                    className="border-indigo-500/30 hover:border-indigo-500/50 hover:bg-indigo-500/10 text-indigo-300 font-semibold"
                  >
                    Admin Portal
                  </Button>
                </Link>

                {/* Sign Up Button for Students */}
                <Link to="/signup">
                  <Button
                    variant="primary"
                    size="sm"
                    className="bg-indigo-600 hover:bg-indigo-500 shadow-md shadow-indigo-600/25"
                  >
                    Sign Up
                  </Button>
                </Link>
              </div>
            )}
          </div>

          {/* Mobile hamburger */}
          <div className="flex md:hidden">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-900 focus-ring"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile dropdown menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-b border-slate-800 bg-slate-950 px-4 pt-2 pb-5 space-y-3">
            <div className="space-y-1">
              {navLinks.map((link) => (
                <NavLink
                  key={link.href}
                  to={link.href}
                  end={link.href === '/'}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition ${
                      isActive
                        ? 'bg-slate-900 text-indigo-400 font-semibold'
                        : 'text-slate-400 hover:text-slate-200'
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
      <footer className="border-t border-slate-900 bg-slate-950 py-10 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center space-x-2">
            <span className="font-bold text-slate-400">Student Spend Tracker</span>
            <span>&bull;</span>
            <span>Indian Rupee (₹) Financial Standard</span>
            <span>&bull;</span>
            <span>Baseline Hostel Fee: ₹2,600/mo</span>
          </div>
          <div className="flex items-center space-x-4">
            <Link to="/dashboard" className="hover:text-slate-300 transition">Dashboard</Link>
            <Link to="/reports" className="hover:text-slate-300 transition">Published Audits</Link>
            <Link to="/admin/login" className="hover:text-indigo-400 transition flex items-center gap-1">
              <Shield className="w-3 h-3 text-indigo-400" /> Admin Portal
            </Link>
          </div>
        </div>
      </footer>

      <ToastContainer />
    </div>
  );
};
