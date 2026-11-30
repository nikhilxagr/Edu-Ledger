import React, { Suspense } from 'react';
import { createBrowserRouter, Navigate, Outlet } from 'react-router-dom';
import { PublicLayout } from './components/layout/PublicLayout';
import { AdminLayout } from './components/layout/AdminLayout';
import { useAuth } from './context/AuthContext';

// Sleek loading skeleton for asynchronous chunk loading
const RouteLoadingFallback: React.FC = () => (
  <div className="w-full min-h-[400px] flex items-center justify-center p-8">
    <div className="flex flex-col items-center gap-3">
      <div className="w-8 h-8 border-2 border-neutral-900 border-t-transparent rounded-full animate-spin" />
      <span className="text-xs font-medium text-neutral-500">
        Loading module...
      </span>
    </div>
  </div>
);

// Lazy Loaded Public Pages
const LandingPage = React.lazy(() => import('./pages/LandingPage').then((m) => ({ default: m.LandingPage })));
const PublicDashboardPage = React.lazy(() => import('./pages/PublicDashboardPage').then((m) => ({ default: m.PublicDashboardPage })));
const PublicReportsPage = React.lazy(() => import('./pages/PublicReportsPage').then((m) => ({ default: m.PublicReportsPage })));
const UserLoginPage = React.lazy(() => import('./pages/auth/UserLoginPage').then((m) => ({ default: m.UserLoginPage })));
const UserSignupPage = React.lazy(() => import('./pages/auth/UserSignupPage').then((m) => ({ default: m.UserSignupPage })));
const AdminLoginPage = React.lazy(() => import('./pages/auth/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage })));
const UnauthorizedPage = React.lazy(() => import('./pages/UnauthorizedPage').then((m) => ({ default: m.UnauthorizedPage })));
const NotFoundPage = React.lazy(() => import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })));
const CalendarPage = React.lazy(() => import('./pages/CalendarPage').then((m) => ({ default: m.CalendarPage })));
const RoomFeesPage = React.lazy(() => import('./pages/RoomFeesPage').then((m) => ({ default: m.RoomFeesPage })));
const SharedExpensesPage = React.lazy(() => import('./pages/SharedExpensesPage').then((m) => ({ default: m.SharedExpensesPage })));
const MyStayPage = React.lazy(() => import('./pages/MyStayPage').then((m) => ({ default: m.MyStayPage })));
const PaymentsPage = React.lazy(() => import('./pages/PaymentsPage').then((m) => ({ default: m.PaymentsPage })));

// Lazy Loaded Super Admin Domain Pages (Isolated Chunks)
const AdminDashboardPage = React.lazy(() => import('./pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })));
const HostelFeeManagementPage = React.lazy(() => import('./pages/admin/HostelFeeManagementPage').then((m) => ({ default: m.HostelFeeManagementPage })));
const MessManagementPage = React.lazy(() => import('./pages/admin/MessManagementPage').then((m) => ({ default: m.MessManagementPage })));
const OutsideSpendingPage = React.lazy(() => import('./pages/admin/OutsideSpendingPage').then((m) => ({ default: m.OutsideSpendingPage })));
const BudgetManagementPage = React.lazy(() => import('./pages/admin/BudgetManagementPage').then((m) => ({ default: m.BudgetManagementPage })));
const AdminReportsPage = React.lazy(() => import('./pages/admin/AdminReportsPage').then((m) => ({ default: m.AdminReportsPage })));
const UserManagementPage = React.lazy(() => import('./pages/admin/UserManagementPage').then((m) => ({ default: m.UserManagementPage })));
const AuditLogsPage = React.lazy(() => import('./pages/admin/AuditLogsPage').then((m) => ({ default: m.AuditLogsPage })));
const SettingsPage = React.lazy(() => import('./pages/admin/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const AdminStaysPage = React.lazy(() => import('./pages/admin/AdminStaysPage').then((m) => ({ default: m.AdminStaysPage })));

// Member or Admin route guard
const AuthGuard: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) {
    return (
      <div className="min-h-screen bg-neutral-50 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-neutral-900 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Outlet />;
};

// Isolated Route Guard for Super Admin routes with session loading check
const AdminGuard: React.FC = () => {
  const { isAuthenticated, isAdmin, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-slate-900 border-t-transparent rounded-full animate-spin" />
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
      { index: true, element: <Suspense fallback={<RouteLoadingFallback />}><LandingPage /></Suspense> },
      { path: 'dashboard', element: <Suspense fallback={<RouteLoadingFallback />}><PublicDashboardPage /></Suspense> },
      { path: 'calendar', element: <Suspense fallback={<RouteLoadingFallback />}><CalendarPage /></Suspense> },
      { path: 'payments', element: <Suspense fallback={<RouteLoadingFallback />}><PaymentsPage /></Suspense> },
      { path: 'reports', element: <Suspense fallback={<RouteLoadingFallback />}><PublicReportsPage /></Suspense> },
      {
        element: <AuthGuard />,
        children: [
          { path: 'room-fees', element: <Suspense fallback={<RouteLoadingFallback />}><RoomFeesPage /></Suspense> },
          { path: 'expenses', element: <Suspense fallback={<RouteLoadingFallback />}><SharedExpensesPage /></Suspense> },
          { path: 'my-stay', element: <Suspense fallback={<RouteLoadingFallback />}><MyStayPage /></Suspense> },
        ],
      },
      { path: 'login', element: <Suspense fallback={<RouteLoadingFallback />}><UserLoginPage /></Suspense> },
      { path: 'signup', element: <Suspense fallback={<RouteLoadingFallback />}><UserSignupPage /></Suspense> },
      { path: 'admin/login', element: <Suspense fallback={<RouteLoadingFallback />}><AdminLoginPage /></Suspense> },
      { path: 'unauthorized', element: <Suspense fallback={<RouteLoadingFallback />}><UnauthorizedPage /></Suspense> },
      { path: '*', element: <Suspense fallback={<RouteLoadingFallback />}><NotFoundPage /></Suspense> },
    ],
  },

  // Admin Routes wrapped in AdminGuard & AdminLayout (Route-Level Code Splitting)
  {
    path: '/admin',
    element: <AdminGuard />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          { index: true, element: <Suspense fallback={<RouteLoadingFallback />}><AdminDashboardPage /></Suspense> },
          { path: 'hostel-fees', element: <Suspense fallback={<RouteLoadingFallback />}><HostelFeeManagementPage /></Suspense> },
          { path: 'mess', element: <Suspense fallback={<RouteLoadingFallback />}><MessManagementPage /></Suspense> },
          { path: 'expenses', element: <Suspense fallback={<RouteLoadingFallback />}><OutsideSpendingPage /></Suspense> },
          { path: 'budgets', element: <Suspense fallback={<RouteLoadingFallback />}><BudgetManagementPage /></Suspense> },
          { path: 'reports', element: <Suspense fallback={<RouteLoadingFallback />}><AdminReportsPage /></Suspense> },
          { path: 'stays', element: <Suspense fallback={<RouteLoadingFallback />}><AdminStaysPage /></Suspense> },
          { path: 'users', element: <Suspense fallback={<RouteLoadingFallback />}><UserManagementPage /></Suspense> },
          { path: 'audit-logs', element: <Suspense fallback={<RouteLoadingFallback />}><AuditLogsPage /></Suspense> },
          { path: 'settings', element: <Suspense fallback={<RouteLoadingFallback />}><SettingsPage /></Suspense> },
        ],
      },
    ],
  },
]);
