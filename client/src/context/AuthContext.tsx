import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { User, UserRole } from '../types';
import { apiClient, clearStoredAuthToken, setStoredAuthToken } from '../services/apiClient';
import { clearAllClientCaches } from '../lib/queryClient';
import { disconnectAuthenticatedSocket } from '../lib/socket';

interface AuthContextType {
  currentUser: User | null;
  role: 'public_visitor' | UserRole;
  memberId: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isMember: boolean;
  isLoading: boolean;
  loginAsStudent: (email: string, password?: string) => Promise<boolean>;
  loginAsAdmin: (email: string, password?: string) => Promise<boolean>;
  signupStudent: (email: string, fullName: string, password?: string) => Promise<boolean>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  refreshSession: () => Promise<void>;
  logout: () => Promise<void>;
  switchPersona: (role: 'visitor' | 'student' | 'admin') => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const AUTH_BROADCAST_CHANNEL = 'student-spend-auth-sync';

function mapApiUser(u: any): User {
  return {
    id: u._id || u.id,
    email: u.email,
    fullName: u.displayName || u.fullName || u.email?.split('@')[0] || 'User',
    displayName: u.displayName,
    role: u.role,
    status: u.status,
    memberId: u.memberId ?? null,
    lastLoginAt: u.lastLoginAt,
    createdAt: u.createdAt,
  };
}

function broadcastAuthChange(type: 'login' | 'logout') {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(AUTH_BROADCAST_CHANNEL);
      ch.postMessage({ type, at: Date.now() });
      ch.close();
    }
  } catch {
    // Ignore environments without BroadcastChannel support
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const refreshSession = useCallback(async () => {
    try {
      const res = await apiClient.get<{ success: boolean; data: { user: any } }>('/auth/me');
      if (res.success && res.data?.user) {
        setCurrentUser(mapApiUser(res.data.user));
      } else {
        setCurrentUser(null);
      }
    } catch {
      setCurrentUser(null);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    (async () => {
      await refreshSession();
      if (isMounted) setIsLoading(false);
    })();

    let channel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel(AUTH_BROADCAST_CHANNEL);
        channel.onmessage = () => {
          void refreshSession();
        };
      }
    } catch {
      // Ignore
    }

    return () => {
      isMounted = false;
      channel?.close();
    };
  }, [refreshSession]);

  const role: 'public_visitor' | UserRole = currentUser ? currentUser.role : 'public_visitor';
  const isAuthenticated = currentUser !== null;
  const isSuperAdmin = currentUser?.role === 'super_admin';
  const isAdmin = currentUser?.role === 'super_admin' || currentUser?.role === 'admin';
  const isMember = currentUser?.role === 'member';
  const memberId = currentUser?.memberId ?? null;

  const loginAsStudent = useCallback(async (email: string, password?: string): Promise<boolean> => {
    setIsLoading(true);
    try {
      const res = await apiClient.post<{ success: boolean; data: { user: any; token?: string } }>('/auth/login', {
        email: email.trim(),
        password: password || '',
      });

      if (res.success && res.data?.user) {
        if (res.data.token) setStoredAuthToken(res.data.token);
        disconnectAuthenticatedSocket();
        clearAllClientCaches();
        setCurrentUser(mapApiUser(res.data.user));
        broadcastAuthChange('login');
        return true;
      }
      return false;
    } catch (err: any) {
      throw new Error(err.message || 'Login failed. Please verify your email and password.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loginAsAdmin = useCallback(async (email: string, password?: string): Promise<boolean> => {
    setIsLoading(true);
    try {
      const res = await apiClient.post<{ success: boolean; data: { user: any; token?: string } }>(
        '/auth/admin/login',
        {
          email: email.trim(),
          password: password || '',
        }
      );

      if (res.success && res.data?.user) {
        if (res.data.token) setStoredAuthToken(res.data.token);
        disconnectAuthenticatedSocket();
        clearAllClientCaches();
        setCurrentUser(mapApiUser(res.data.user));
        broadcastAuthChange('login');
        return true;
      }
      return false;
    } catch (err: any) {
      throw new Error(err.message || 'Administrative authentication failed. Please verify credentials.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const signupStudent = useCallback(
    async (email: string, fullName: string, password?: string): Promise<boolean> => {
      setIsLoading(true);
      try {
        const res = await apiClient.post<{ success: boolean; data: { user: any; token?: string } }>('/auth/signup', {
          email: email.trim(),
          displayName: fullName.trim(),
          password: password || '',
        });

        if (res.success && res.data?.user) {
          if (res.data.token) setStoredAuthToken(res.data.token);
          clearAllClientCaches();
          setCurrentUser(mapApiUser(res.data.user));
          broadcastAuthChange('login');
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

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    await apiClient.post('/auth/password', { currentPassword, newPassword });
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiClient.post('/auth/logout');
    } catch {
      // Clean up local state regardless of network response
    }
    clearStoredAuthToken();
    disconnectAuthenticatedSocket();
    clearAllClientCaches();
    setCurrentUser(null);
    broadcastAuthChange('logout');
  }, []);

  const switchPersona = useCallback((_target: 'visitor' | 'student' | 'admin') => {
    // Disabled in live authentication mode
  }, []);

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        role,
        memberId,
        isAuthenticated,
        isAdmin,
        isSuperAdmin,
        isMember,
        isLoading,
        loginAsStudent,
        loginAsAdmin,
        signupStudent,
        changePassword,
        refreshSession,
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
