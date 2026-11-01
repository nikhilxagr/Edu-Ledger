import React, { createContext, useContext } from 'react';

interface ThemeContextType {
  theme: 'light';
  toggleTheme: () => void;
  setTheme: (theme: 'light') => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Enforce pure white light mode unconditionally
  const root = typeof document !== 'undefined' ? document.documentElement : null;
  if (root) {
    root.classList.remove('dark');
    root.classList.add('light');
    try {
      localStorage.removeItem('sst_theme');
    } catch {
      // Ignore
    }
  }

  const toggleTheme = () => {
    // Keep clean light mode
    if (root) {
      root.classList.remove('dark');
      root.classList.add('light');
    }
  };

  const setTheme = () => {
    if (root) {
      root.classList.remove('dark');
      root.classList.add('light');
    }
  };

  return (
    <ThemeContext.Provider value={{ theme: 'light', toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
