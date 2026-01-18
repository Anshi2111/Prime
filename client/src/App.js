import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

// Import axios config to initialize interceptors
import './utils/axiosConfig';

import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { FinanceProvider } from './contexts/FinanceContext';
import Login from './components/Auth/Login';
import Register from './components/Auth/Register';
import AuthCallback from './components/Auth/AuthCallback';
import Onboarding from './components/Onboarding/Onboarding';
import Dashboard from './components/Dashboard/Dashboard';
import BudgetPlanning from './components/BudgetPlanning/BudgetPlanning';
import MoneyAllocation from './components/MoneyAllocation/MoneyAllocation';
import Categories from './components/Categories/Categories';
import Transactions from './components/Transactions/Transactions';
import Analytics from './components/Analytics/Analytics';
import AIGuidance from './components/AIGuidance/AIGuidance';
import MonthlyComparison from './components/MonthlyComparison/MonthlyComparison';
import HowItWorks from './components/HowItWorks/HowItWorks';
import Settings from './components/Settings/Settings';
import TermsAndConditions from './components/Legal/TermsAndConditions';
import PrivacyPolicy from './components/Legal/PrivacyPolicy';
import Layout from './components/Layout/Layout';
import LoadingSpinner from './components/UI/LoadingSpinner';
import SplashScreen from './components/UI/SplashScreen';
import ErrorBoundary from './components/UI/ErrorBoundary';
import ExpensePieChartDemo from './components/Charts/ExpensePieChartDemo';
import SimpleAnalyticsIntegration from './components/Charts/SimpleAnalyticsIntegration';

import './App.css';

function App() {
  const [showSplash, setShowSplash] = useState(true);

  const handleSplashComplete = () => {
    setShowSplash(false);
  };

  if (showSplash) {
    return <SplashScreen onComplete={handleSplashComplete} />;
  }

  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <FinanceProvider>
            <Router
              future={{
                v7_startTransition: true,
                v7_relativeSplatPath: true
              }}
            >
              <div className="App">
                <AppRoutes />
                <ToastContainer
                  position="bottom-center"
                  autoClose={4000}
                  hideProgressBar={false}
                  newestOnTop={false}
                  closeOnClick
                  rtl={false}
                  pauseOnFocusLoss
                  draggable
                  pauseOnHover
                  theme="colored"
                  toastClassName="custom-toast"
                />
              </div>
            </Router>
          </FinanceProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

function AppRoutes() {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingSpinner />;
  }

  // Check if user needs onboarding
  const needsOnboarding = user && !user.onboardingCompleted;

  return (
    <Routes>
      {/* Public routes */}
      <Route path="/login" element={!user ? <Login /> : <Navigate to="/dashboard" />} />
      <Route path="/register" element={!user ? <Register /> : <Navigate to="/dashboard" />} />
      <Route path="/auth/callback" element={<AuthCallback />} />
      <Route path="/terms" element={<TermsAndConditions />} />
      <Route path="/privacy" element={<PrivacyPolicy />} />
      <Route path="/chart-demo" element={<ExpensePieChartDemo />} />
      <Route path="/simple-chart" element={<SimpleAnalyticsIntegration />} />
      
      {/* Onboarding route */}
      <Route path="/onboarding" element={needsOnboarding ? <Onboarding /> : <Navigate to="/dashboard" />} />
      
      {/* Protected routes */}
      <Route path="/" element={user ? (needsOnboarding ? <Navigate to="/onboarding" /> : <Layout />) : <Navigate to="/login" />}>
        <Route index element={<Navigate to="/dashboard" />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="budget" element={<BudgetPlanning />} />
        <Route path="budget-planning" element={<BudgetPlanning />} />
        <Route path="money-allocation" element={<MoneyAllocation />} />
        <Route path="categories" element={<Categories />} />
        <Route path="transactions" element={<Transactions />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="monthly-comparison" element={<MonthlyComparison />} />
        <Route path="ai-guidance" element={<AIGuidance />} />
        <Route path="how-it-works" element={<HowItWorks />} />
        <Route path="settings" element={<Settings />} />
      </Route>
      
      {/* Catch all */}
      <Route path="*" element={<Navigate to={user ? "/dashboard" : "/login"} />} />
    </Routes>
  );
}

export default App;