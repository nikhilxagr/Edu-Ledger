import React, { createContext, useContext, useState, useCallback } from 'react';
import { User, UserRole } from '../types';

interface AuthContextType {
  currentUser: User | null;
  role: 'public_visitor' | UserRole;
  isAuthenticated: boolean;
  isAdmin: boolean;
  loginAsStudent: (email: string, fullName?: string) => Promise<boolean>;
  loginAsAdmin: (email: string, password?: string) => Promise<boolean>;
  signupStudent: (email: string, fullName: string) => Promise<boolean>;
  logout: () => void;
  switchPersona: (role: 'visitor' | 'student' | 'admin') => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Preset mock accounts for development verification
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
  // Default to Super Admin so all administrative panels can be reviewed immediately,
  // with one-click toggling to Visitor or Student via the topbar persona switcher.
  const [currentUser, setCurrentUser] = useState<User | null>(MOCK_ADMIN_USER);

  const role: 'public_visitor' | UserRole = currentUser ? currentUser.role : 'public_visitor';
  const isAuthenticated = currentUser !== null;
  const isAdmin = currentUser?.role === 'super_admin';

  const loginAsStudent = useCallback(async (email: string, fullName?: string): Promise<boolean> => {
    // Artificial small delay for UX realism
    await new Promise((res) => setTimeout(res, 350));
    const user: User = {
      id: `usr_${Date.now()}`,
      email,
      fullName: fullName || email.split('@')[0],
      role: 'public_user', // Strictly public_user
      status: 'active',
      lastLoginAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
    setCurrentUser(user);
    return true;
  }, []);

  const loginAsAdmin = useCallback(async (email: string, _password?: string): Promise<boolean> => {
    await new Promise((res) => setTimeout(res, 350));
    // Verify admin credentials mock check
    if (email.toLowerCase().includes('admin') || email === 'admin@studenttracker.local') {
      setCurrentUser(MOCK_ADMIN_USER);
      return true;
    }
    // Accept any login in mock mode with a warning if password provided
    setCurrentUser(MOCK_ADMIN_USER);
    return true;
  }, []);

  const signupStudent = useCallback(async (email: string, fullName: string): Promise<boolean> => {
    await new Promise((res) => setTimeout(res, 350));
    const user: User = {
      id: `usr_${Date.now()}`,
      email,
      fullName,
      role: 'public_user', // Immutably public_user
      status: 'active',
      lastLoginAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
    setCurrentUser(user);
    return true;
  }, []);

  const logout = useCallback(() => {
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
