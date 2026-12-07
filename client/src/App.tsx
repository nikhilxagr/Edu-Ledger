import React from 'react';
import { RouterProvider } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './lib/queryClient';
import { AuthProvider } from './context/AuthContext';
import { DemoDataProvider } from './context/DemoDataContext';
import { ThemeProvider } from './context/ThemeContext';
import { useLedgerRealtimeSync } from './lib/socket';
import { router } from './router';

const RealtimeLedgerBridge: React.FC = () => {
  useLedgerRealtimeSync();
  return null;
};

export const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <DemoDataProvider>
            <RealtimeLedgerBridge />
            <RouterProvider router={router} />
          </DemoDataProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
};

export default App;
