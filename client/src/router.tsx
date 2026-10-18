import React from 'react';
import { createBrowserRouter, Navigate, Outlet } from 'react-router-dom';
import { PublicLayout } from './components/layout/PublicLayout';
import { AdminLayout } from './components/layout/AdminLayout';
import { LandingPage } from './pages/LandingPage';
import { PublicDashboardPage } from './pages/PublicDashboardPage';
import { PublicReportsPage } from './pages/PublicReportsPage';
import { UserLoginPage } from './pages/auth/UserLoginPage';
import { UserSignupPage } from './pages/auth/UserSignupPage';
import { AdminLoginPage } from './pages/auth/AdminLoginPage';
import { UnauthorizedPage } from './pages/UnauthorizedPage';
import { NotFoundPage } from './pages/NotFoundPage';

// Admin Pages
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { HostelFeeManagementPage } from './pages/admin/HostelFeeManagementPage';
import { MessManagementPage } from './pages/admin/MessManagementPage';
import { OutsideSpendingPage } from './pages/admin/OutsideSpendingPage';
import { BudgetManagementPage } from './pages/admin/BudgetManagementPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';
import { UserManagementPage } from './pages/admin/UserManagementPage';
import { AuditLogsPage } from './pages/admin/AuditLogsPage';
import { SettingsPage } from './pages/admin/SettingsPage';
import { useAuth } from './context/AuthContext';

// Isolated Route Guard for Super Admin routes with session loading check
const AdminGuard: React.FC = () => {
  const { isAuthenticated, isAdmin, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" replace />;
  }

  if (!isAdmin) {
    return <Navigate to="/unauthorized" replace />;
  }

  return <Outlet />;
};

export const router = createBrowserRouter([
  // Public Routes wrapped in PublicLayout
  {
    path: '/',
    element: <PublicLayout />,
    children: [
      { index: true, element: <LandingPage /> },
      { path: 'dashboard', element: <PublicDashboardPage /> },
      { path: 'reports', element: <PublicReportsPage /> },
      { path: 'login', element: <UserLoginPage /> },
      { path: 'signup', element: <UserSignupPage /> },
      { path: 'admin/login', element: <AdminLoginPage /> },
      { path: 'unauthorized', element: <UnauthorizedPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },

  // Admin Routes wrapped in AdminGuard & AdminLayout
  {
    path: '/admin',
    element: <AdminGuard />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          { index: true, element: <AdminDashboardPage /> },
          { path: 'hostel-fees', element: <HostelFeeManagementPage /> },
          { path: 'mess', element: <MessManagementPage /> },
          { path: 'expenses', element: <OutsideSpendingPage /> },
          { path: 'budgets', element: <BudgetManagementPage /> },
          { path: 'reports', element: <AdminReportsPage /> },
          { path: 'users', element: <UserManagementPage /> },
          { path: 'audit-logs', element: <AuditLogsPage /> },
          { path: 'settings', element: <SettingsPage /> },
        ],
      },
    ],
  },
]);
