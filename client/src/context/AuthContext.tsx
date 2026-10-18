import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { User, UserRole } from '../types';
import { apiClient } from '../services/apiClient';

interface AuthContextType {
  currentUser: User | null;
  role: 'public_visitor' | UserRole;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isLoading: boolean;
  loginAsStudent: (email: string, password?: string) => Promise<boolean>;
  loginAsAdmin: (email: string, password?: string) => Promise<boolean>;
  signupStudent: (email: string, fullName: string, password?: string) => Promise<boolean>;
  logout: () => Promise<void>;
  switchPersona: (role: 'visitor' | 'student' | 'admin') => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Preset mock accounts for offline/demo verification
const MOCK_ADMIN_USER: User = {
  id: 'usr_admin_1',
  email: 'admin@studenttracker.local',
  fullName: 'Ramesh Sundaram (Warden)',
  role: 'super_admin',
  status: 'active',
  lastLoginAt: new Date().toISOString(),
  createdAt: '2026-08-01T10:00:00Z',
};

const MOCK_STUDENT_USER: User = {
  id: 'usr_student_1',
  email: 'aarav.sharma@college.edu',
  fullName: 'Aarav Sharma',
  role: 'public_user',
  status: 'active',
  lastLoginAt: new Date().toISOString(),
  createdAt: '2026-08-15T12:30:00Z',
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Restore authenticated session on mount / page reload
  useEffect(() => {
    let isMounted = true;

    const restoreSession = async () => {
      try {
        const res = await apiClient.get<{ success: boolean; data: { user: any } }>('/auth/me');
        if (isMounted && res.success && res.data?.user) {
          const u = res.data.user;
          setCurrentUser({
            id: u._id || u.id,
            email: u.email,
            fullName: u.displayName || u.fullName || u.email.split('@')[0],
            role: u.role,
            status: u.status,
            lastLoginAt: u.lastLoginAt,
            createdAt: u.createdAt,
          });
        }
      } catch {
        // Unauthenticated or offline: leave currentUser as null
        if (isMounted) {
          setCurrentUser(null);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    restoreSession();

    return () => {
      isMounted = false;
    };
  }, []);

  const role: 'public_visitor' | UserRole = currentUser ? currentUser.role : 'public_visitor';
  const isAuthenticated = currentUser !== null;
  const isAdmin = currentUser?.role === 'super_admin';

  const loginAsStudent = useCallback(
    async (email: string, password?: string): Promise<boolean> => {
      setIsLoading(true);
      try {
        const res = await apiClient.post<{ success: boolean; data: { user: any } }>(
          '/auth/login',
          {
            email,
            password: password || 'DefaultStudentPass123!',
          }
        );

        if (res.success && res.data?.user) {
          const u = res.data.user;
          setCurrentUser({
            id: u._id || u.id,
            email: u.email,
            fullName: u.displayName || u.fullName || u.email.split('@')[0],
            role: u.role,
            status: u.status,
            lastLoginAt: u.lastLoginAt,
            createdAt: u.createdAt,
          });
          return true;
        }
        return false;
      } catch (err: any) {
        // If API server is not connected during local standalone UI preview, allow mock fallback
        if (err.message && (err.message.includes('Failed to fetch') || err.status === 500)) {
          const fallbackUser: User = {
            id: `usr_${Date.now()}`,
            email,
            fullName: email.split('@')[0],
            role: 'public_user',
            status: 'active',
            lastLoginAt: new Date().toISOString(),
            createdAt: new Date().toISOString(),
          };
          setCurrentUser(fallbackUser);
          return true;
        }
        throw new Error(err.message || 'Login failed. Please verify your credentials.');
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  const loginAsAdmin = useCallback(
    async (email: string, password?: string): Promise<boolean> => {
      setIsLoading(true);
      try {
        const res = await apiClient.post<{ success: boolean; data: { user: any } }>(
          '/auth/admin/login',
          {
            email,
            password: password || 'SuperAdminSecret123!',
          }
        );

        if (res.success && res.data?.user) {
          const u = res.data.user;
          setCurrentUser({
            id: u._id || u.id,
            email: u.email,
            fullName: u.displayName || u.fullName || 'Super Admin',
            role: u.role,
            status: u.status,
            lastLoginAt: u.lastLoginAt,
            createdAt: u.createdAt,
          });
          return true;
        }
        return false;
      } catch (err: any) {
        if (err.message && (err.message.includes('Failed to fetch') || err.status === 500)) {
          setCurrentUser(MOCK_ADMIN_USER);
          return true;
        }
        throw new Error(err.message || 'Administrative authentication failed.');
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  const signupStudent = useCallback(
    async (email: string, fullName: string, password?: string): Promise<boolean> => {
      setIsLoading(true);
      try {
        const res = await apiClient.post<{ success: boolean; data: { user: any } }>(
          '/auth/signup',
          {
            email,
            displayName: fullName,
            password: password || 'StudentStrong123!',
          }
        );

        if (res.success && res.data?.user) {
          const u = res.data.user;
          setCurrentUser({
            id: u._id || u.id,
            email: u.email,
            fullName: u.displayName || u.fullName,
            role: u.role,
            status: u.status,
            lastLoginAt: u.lastLoginAt,
            createdAt: u.createdAt,
          });
          return true;
        }
        return false;
      } catch (err: any) {
        if (err.message && (err.message.includes('Failed to fetch') || err.status === 500)) {
          const fallbackUser: User = {
            id: `usr_${Date.now()}`,
            email,
            fullName,
            role: 'public_user',
            status: 'active',
            lastLoginAt: new Date().toISOString(),
            createdAt: new Date().toISOString(),
          };
          setCurrentUser(fallbackUser);
          return true;
        }
        throw new Error(err.message || 'Registration failed.');
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await apiClient.post('/auth/logout');
    } catch {
      // Clean up local state regardless of network response
    }
    setCurrentUser(null);
  }, []);

  const switchPersona = useCallback((target: 'visitor' | 'student' | 'admin') => {
    if (target === 'visitor') {
      setCurrentUser(null);
    } else if (target === 'student') {
      setCurrentUser(MOCK_STUDENT_USER);
    } else if (target === 'admin') {
      setCurrentUser(MOCK_ADMIN_USER);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        role,
        isAuthenticated,
        isAdmin,
        isLoading,
        loginAsStudent,
        loginAsAdmin,
        signupStudent,
        logout,
        switchPersona,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
