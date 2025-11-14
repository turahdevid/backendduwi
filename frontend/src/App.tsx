import React from 'react';
import DashboardPage from './pages/Dashboard';
import LoginPage from './pages/Login';
import { useAppSelector } from './store/store';
import { selectAuth } from './store/slices/authSlice';

const App: React.FC = () => {
  const { isAuthenticated } = useAppSelector(selectAuth);
  return isAuthenticated ? <DashboardPage /> : <LoginPage />;
};

export default App;
