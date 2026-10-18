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
        const res = await apiClient.post<{ success: boolean; data: { user: any }; message?: string }>(
          '/auth/login',
          {
            email: email.trim(),
            password: password || '',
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
        throw new Error(err.message || 'Login failed. Please verify your email and password.');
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
        const res = await apiClient.post<{ success: boolean; data: { user: any }; message?: string }>(
          '/auth/admin/login',
          {
            email: email.trim(),
            password: password || '',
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
        throw new Error(err.message || 'Administrative authentication failed. Please verify credentials.');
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
        const res = await apiClient.post<{ success: boolean; data: { user: any }; message?: string }>(
          '/auth/signup',
          {
            email: email.trim(),
            displayName: fullName.trim(),
            password: password || '',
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
        throw new Error(err.message || 'Registration failed. Please try again.');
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

  const switchPersona = useCallback((_target: 'visitor' | 'student' | 'admin') => {
    // Disabled in production/live auth mode to prevent automatic mock logins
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
