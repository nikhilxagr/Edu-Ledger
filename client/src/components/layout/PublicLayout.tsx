import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Menu, X, Shield, LogIn, LayoutDashboard, FileText, Home, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { PrototypeBanner } from '../ui/PrototypeBanner';
import { ToastContainer } from '../ui/ToastContainer';
import { Button } from '../ui/Button';

export const PublicLayout: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { isAuthenticated, isAdmin, currentUser, logout } = useAuth();
  const navigate = useNavigate();

  const navLinks = [
    { label: 'Home', href: '/', icon: <Home className="w-4 h-4" /> },
    { label: 'Public Dashboard', href: '/dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { label: 'Published Reports', href: '/reports', icon: <FileText className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      <PrototypeBanner />

      {/* Main Top Header */}
      <header className="border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Brand Logo */}
          <Link to="/" className="flex items-center space-x-3 group">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white font-extrabold text-lg shadow-md shadow-indigo-600/30 group-hover:bg-indigo-500 transition">
              ₹
            </div>
            <div>
              <span className="text-base font-extrabold text-slate-100 tracking-tight block">
                Student Spend Tracker
              </span>
              <span className="text-[10px] uppercase font-semibold text-indigo-400 tracking-wider">
                Hostel & Living Finance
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
                  `flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-sm font-medium transition ${
                    isActive
                      ? 'bg-slate-900 text-indigo-400 font-semibold border border-slate-800'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
                  }`
                }
              >
                {link.icon}
                {link.label}
              </NavLink>
            ))}
          </nav>

          {/* Action CTAs */}
          <div className="hidden md:flex items-center space-x-3">
            {isAuthenticated ? (
              <div className="flex items-center gap-3">
                {isAdmin ? (
                  <Button
                    variant="primary"
                    size="sm"
                    iconLeft={<Shield className="w-4 h-4" />}
                    onClick={() => navigate('/admin')}
                  >
                    Admin Console
                  </Button>
                ) : (
                  <span className="text-xs text-slate-400 font-medium px-2 py-1 bg-slate-900 rounded-md border border-slate-800">
                    Logged in as: <strong className="text-slate-200">{currentUser?.fullName}</strong>
                  </span>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  iconLeft={<LogOut className="w-4 h-4" />}
                  onClick={logout}
                >
                  Logout
                </Button>
              </div>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm" iconLeft={<LogIn className="w-4 h-4" />}>
                    Sign In
                  </Button>
                </Link>
                <Link to="/signup">
                  <Button variant="secondary" size="sm">
                    Sign Up
                  </Button>
                </Link>
                <Link to="/admin/login">
                  <Button
                    variant="outline"
                    size="sm"
                    iconLeft={<Shield className="w-3.5 h-3.5 text-indigo-400" />}
                  >
                    Admin
                  </Button>
                </Link>
              </>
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
          <div className="md:hidden border-b border-slate-800 bg-slate-950 px-4 pt-2 pb-4 space-y-2">
            {navLinks.map((link) => (
              <NavLink
                key={link.href}
                to={link.href}
                end={link.href === '/'}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition ${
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

            <div className="pt-3 border-t border-slate-800/80 flex flex-col gap-2">
              {isAuthenticated ? (
                <>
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
                    }}
                  >
                    Logout
                  </Button>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <Link to="/login" onClick={() => setMobileMenuOpen(false)}>
                      <Button variant="outline" size="sm" fullWidth>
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
                    <Button variant="primary" size="sm" fullWidth iconLeft={<Shield className="w-4 h-4" />}>
                      Super Admin Portal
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
            <span>Default Hostel Fee: ₹2,600/mo</span>
          </div>
          <div className="flex items-center space-x-4">
            <Link to="/dashboard" className="hover:text-slate-300 transition">Dashboard</Link>
            <Link to="/reports" className="hover:text-slate-300 transition">Published Audits</Link>
            <Link to="/admin/login" className="hover:text-indigo-400 transition">Admin Portal</Link>
          </div>
        </div>
      </footer>

      <ToastContainer />
    </div>
  );
};
