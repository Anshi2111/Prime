import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { FiCreditCard, FiTrendingUp, FiTarget, FiZap } from 'react-icons/fi';
import { useAuth } from '../../contexts/AuthContext';
import { useFinance } from '../../contexts/FinanceContext';
import QuickPaymentModal from '../QuickPayment/QuickPaymentModal';
import AIInsights from '../AIInsights/AIInsights';
import LoadingSpinner from '../UI/LoadingSpinner';
import IncomeRequired from '../UI/IncomeRequired';
import './Dashboard.css';

const Dashboard = () => {
  const { user } = useAuth();
  const { 
    monthlyIncome,
    categories,
    fixedExpenses,
    totalSpent,
    remainingBalance,
    totalCategories,
    loading: financeLoading,
    fetchAllFinanceData
  } = useFinance();
  
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [selectedFixedExpense, setSelectedFixedExpense] = useState(null);
  const [showQuickPayment, setShowQuickPayment] = useState(false);
  const [showAIInsights, setShowAIInsights] = useState(false);
  
  // Request cancellation support
  const abortControllerRef = useRef(null);

  useEffect(() => {
    console.log('Dashboard useEffect triggered, user:', user);
    if (user?.monthlySalary > 0) {
      fetchRecentTransactions();
    } else {
      setLoading(false);
    }

    // Cleanup function to cancel requests on unmount
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [user?.monthlySalary, user?.id, user]); // Added user to dependencies

  // Check if user has set monthly income
  if (!financeLoading && !loading && (!user?.monthlySalary || user.monthlySalary <= 0)) {
    return <IncomeRequired />;
  }

  const fetchRecentTransactions = async () => {
    try {
      // Cancel any existing requests
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }

      // Create new abort controller for this request
      abortControllerRef.current = new AbortController();
      const signal = abortControllerRef.current.signal;

      console.log('Fetching recent transactions...');
      
      const transactionsRes = await axios.get('/api/transactions?limit=5', { signal });

      // Check if request was cancelled
      if (signal.aborted) {
        // Don't log cancellation as it's expected behavior during re-renders
        return;
      }

      console.log('Transactions response:', transactionsRes.data);
      setTransactions(transactionsRes.data.transactions || []);
    } catch (error) {
      if (error.name === 'CanceledError' || error.code === 'ERR_CANCELED') {
        console.log('Transactions fetch was cancelled');
        return;
      }
      
      console.error('Failed to fetch transactions:', error);
      toast.error('Failed to load recent transactions');
    } finally {
      setLoading(false);
      // Clear the abort controller reference
      abortControllerRef.current = null;
    }
  };

  const handlePayNow = (category) => {
    setSelectedCategory(category);
    setSelectedFixedExpense(null);
    setShowQuickPayment(true);
  };

  const handleFixedExpensePayment = (fixedExpense) => {
    setSelectedFixedExpense(fixedExpense);
    setSelectedCategory(null);
    setShowQuickPayment(true);
  };

  const handlePaymentSuccess = () => {
    setShowQuickPayment(false);
    setSelectedCategory(null);
    setSelectedFixedExpense(null);
    fetchAllFinanceData(); // Refresh FinanceContext data
    fetchRecentTransactions(); // Refresh recent transactions
    toast.success('Payment completed successfully!');
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  if (loading) {
    return <LoadingSpinner />;
  }

  // Use FinanceContext data for consistent calculations
  const totalBalance = remainingBalance || 0; // monthlyIncome - totalSpent
  const totalSpentAmount = totalSpent || 0; // sum of actual spending
  const monthlySalary = monthlyIncome || 0; // from FinanceContext
  const totalCategoriesCount = totalCategories || 0; // fixed + variable count

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <div>
          <h1 className="dashboard-title">Dashboard</h1>
          <p className="dashboard-subtitle">
            Overview of your spending and budget
          </p>
        </div>
        <div className="dashboard-actions">
          <button 
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setLoading(true);
              fetchAllFinanceData();
              fetchRecentTransactions();
            }}
            disabled={loading || financeLoading}
            title="Refresh dashboard data"
          >
            {(loading || financeLoading) ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* Overview Cards */}
      <div className="overview-cards">
        <div className="overview-card">
          <div className="card-icon">
            <FiCreditCard />
          </div>
          <div className="card-content">
            <div className="card-value">{formatCurrency(totalBalance)}</div>
            <div className="card-label">Total Balance</div>
          </div>
        </div>

        <div className="overview-card">
          <div className="card-icon">
            <FiTrendingUp />
          </div>
          <div className="card-content">
            <div className="card-value">{formatCurrency(monthlySalary)}</div>
            <div className="card-label">Monthly Salary</div>
          </div>
        </div>

        <div className="overview-card">
          <div className="card-icon">
            <FiTrendingUp />
          </div>
          <div className="card-content">
            <div className="card-value">{formatCurrency(totalSpentAmount)}</div>
            <div className="card-label">Total Spent</div>
          </div>
        </div>

        <div className="overview-card">
          <div className="card-icon">
            <FiTarget />
          </div>
          <div className="card-content">
            <div className="card-value">{totalCategoriesCount}</div>
            <div className="card-label">Categories</div>
          </div>
        </div>

        {/* AI Insights Card */}
        <div className="overview-card ai-insights-card" onClick={() => setShowAIInsights(true)}>
          <div className="card-icon ai-icon">
            <FiZap />
          </div>
          <div className="card-content">
            <div className="card-value">AI Insights</div>
            <div className="card-label">Get personalized guidance</div>
          </div>
        </div>
      </div>

      {/* Quick Payment Section */}
      <div className="quick-payment-section">
        <div className="section-header">
          <h2 className="section-title">Quick Actions</h2>
          <p className="section-subtitle">
            Make payments for both fixed and variable expenses
          </p>
        </div>

        {/* Combined Payment Cards - Fixed and Variable Expenses */}
        {(fixedExpenses.length > 0 || categories.length > 0) && (
          <div className="payment-subsection">
            <h3 className="subsection-title">💰 All Expenses</h3>
            <div className="payment-cards">
              {/* Fixed Expenses Cards - Unified Design */}
              {fixedExpenses.map(expense => (
                <div key={`fixed-${expense.id}`} className="payment-card unified-expense-card">
                  <div className="payment-card-header">
                    <div 
                      className="category-color"
                      style={{ backgroundColor: '#EF4444' }}
                    />
                    <div className="category-info">
                      <h3 className="category-name">
                        {expense.category_name}
                        <span className="expense-badge fixed-badge">Fixed</span>
                      </h3>
                      <div className="category-balance">
                        {formatCurrency(expense.amount)}
                        <span className="balance-label"> Monthly</span>
                      </div>
                      {expense.description && (
                        <div className="expense-description">{expense.description}</div>
                      )}
                    </div>
                  </div>
                  <button
                    className="pay-now-btn unified-pay-btn"
                    onClick={() => handleFixedExpensePayment(expense)}
                  >
                    Pay Now
                  </button>
                </div>
              ))}

              {/* Variable Categories Cards - Unified Design */}
              {categories.map(category => (
                <div key={`variable-${category.id}`} className="payment-card unified-expense-card">
                  <div className="payment-card-header">
                    <div 
                      className="category-color"
                      style={{ backgroundColor: category.color }}
                    />
                    <div className="category-info">
                      <h3 className="category-name">
                        {category.name}
                        <span className="expense-badge variable-badge">Variable</span>
                      </h3>
                      <div className="category-balance">
                        {formatCurrency(category.remainingAmount || 0)}
                        <span className="balance-label"> Available</span>
                      </div>
                    </div>
                  </div>
                  <button
                    className="pay-now-btn unified-pay-btn"
                    onClick={() => handlePayNow(category)}
                    disabled={(category.remainingAmount || 0) <= 0}
                  >
                    Pay Now
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Empty State */}
        {categories.length === 0 && fixedExpenses.length === 0 && (
          <div className="empty-state">
            <p>No expenses found. Create budget categories and fixed expenses to start managing your finances.</p>
          </div>
        )}
      </div>

      {/* Recent Transactions */}
      {transactions.length > 0 && (
        <div className="recent-transactions">
          <div className="section-header">
            <h2 className="section-title">Recent Transactions</h2>
          </div>
          <div className="transactions-list">
            {transactions.map(transaction => (
              <div key={transaction.id} className="transaction-item">
                <div 
                  className="transaction-color"
                  style={{ backgroundColor: transaction.category_color }}
                />
                <div className="transaction-info">
                  <div className="transaction-category">{transaction.category_name}</div>
                  <div className="transaction-description">
                    {transaction.description || 'No description'}
                  </div>
                </div>
                <div className="transaction-amount">
                  -{formatCurrency(transaction.amount)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Unified Payment Modal - Handles both Fixed and Variable Expenses */}
      {showQuickPayment && (selectedCategory || selectedFixedExpense) && (
        <QuickPaymentModal
          category={selectedCategory}
          fixedExpense={selectedFixedExpense}
          onSuccess={handlePaymentSuccess}
          onCancel={() => {
            setShowQuickPayment(false);
            setSelectedCategory(null);
            setSelectedFixedExpense(null);
          }}
        />
      )}

      {/* AI Insights Modal */}
      {showAIInsights && (
        <AIInsights onClose={() => setShowAIInsights(false)} />
      )}
    </div>
  );
};

export default Dashboard;