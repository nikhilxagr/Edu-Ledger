import React from 'react';
import { RouterProvider } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { DemoDataProvider } from './context/DemoDataContext';
import { router } from './router';

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <DemoDataProvider>
        <RouterProvider router={router} />
      </DemoDataProvider>
    </AuthProvider>
  );
};

export default App;
