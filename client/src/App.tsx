import React from 'react';
import { RouterProvider } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { DemoDataProvider } from './context/DemoDataContext';
import { ThemeProvider } from './context/ThemeContext';
import { router } from './router';

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <AuthProvider>
        <DemoDataProvider>
          <RouterProvider router={router} />
        </DemoDataProvider>
      </AuthProvider>
    </ThemeProvider>
  );
};

export default App;
