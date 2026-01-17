import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { FiCreditCard, FiTrendingUp, FiTarget } from 'react-icons/fi';
import { useAuth } from '../../contexts/AuthContext';
import QuickPaymentModal from '../QuickPayment/QuickPaymentModal';
import LoadingSpinner from '../UI/LoadingSpinner';
import IncomeRequired from '../UI/IncomeRequired';
import './Dashboard.css';

const Dashboard = () => {
  const { user } = useAuth();
  const [categories, setCategories] = useState([]);
  const [summary, setSummary] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [showQuickPayment, setShowQuickPayment] = useState(false);

  useEffect(() => {
    if (user?.monthlySalary > 0) {
      fetchDashboardData();
    } else {
      setLoading(false);
    }
  }, [user]);

  // Check if user has set monthly income
  if (!loading && (!user?.monthlySalary || user.monthlySalary <= 0)) {
    return <IncomeRequired />;
  }

  const fetchDashboardData = async () => {
    try {
      const [categoriesRes, summaryRes, transactionsRes] = await Promise.all([
        axios.get('/api/categories'),
        axios.get('/api/budget/summary'),
        axios.get('/api/transactions?limit=5')
      ]);

      setCategories(categoriesRes.data.categories);
      setSummary(summaryRes.data);
      setTransactions(transactionsRes.data.transactions);
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
      toast.error('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const handlePayNow = (category) => {
    setSelectedCategory(category);
    setShowQuickPayment(true);
  };

  const handlePaymentSuccess = () => {
    setShowQuickPayment(false);
    setSelectedCategory(null);
    fetchDashboardData();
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

  const totalBalance = categories.reduce((sum, cat) => sum + cat.current_balance, 0);
  const totalSpent = summary?.currentBalance ? summary.totalAllocated - summary.currentBalance : 0;

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <h1 className="dashboard-title">Dashboard</h1>
        <p className="dashboard-subtitle">
          Overview of your spending and budget
        </p>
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
            <div className="card-value">{formatCurrency(summary?.monthlySalary || 0)}</div>
            <div className="card-label">Monthly Salary</div>
          </div>
        </div>

        <div className="overview-card">
          <div className="card-icon">
            <FiTrendingUp />
          </div>
          <div className="card-content">
            <div className="card-value">{formatCurrency(totalSpent)}</div>
            <div className="card-label">Total Spent</div>
          </div>
        </div>

        <div className="overview-card">
          <div className="card-icon">
            <FiTarget />
          </div>
          <div className="card-content">
            <div className="card-value">{categories.length}</div>
            <div className="card-label">Categories</div>
          </div>
        </div>
      </div>

      {/* Quick Payment Section */}
      <div className="quick-payment-section">
        <div className="section-header">
          <h2 className="section-title">Quick Payment</h2>
          <p className="section-subtitle">
            Pay directly from your budget categories
          </p>
        </div>

        {categories.length === 0 ? (
          <div className="empty-state">
            <p>No categories found. Create budget categories to start making payments.</p>
          </div>
        ) : (
          <div className="payment-cards">
            {categories.map(category => (
              <div key={category.id} className="payment-card">
                <div className="payment-card-header">
                  <div 
                    className="category-color"
                    style={{ backgroundColor: category.color }}
                  />
                  <div className="category-info">
                    <h3 className="category-name">{category.name}</h3>
                    <div className="category-balance">
                      {formatCurrency(category.current_balance)}
                    </div>
                  </div>
                </div>
                <button
                  className="pay-now-btn"
                  onClick={() => handlePayNow(category)}
                  disabled={category.current_balance <= 0}
                >
                  Pay Now
                </button>
              </div>
            ))}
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

      {/* Quick Payment Modal */}
      {showQuickPayment && selectedCategory && (
        <QuickPaymentModal
          category={selectedCategory}
          onSuccess={handlePaymentSuccess}
          onCancel={() => {
            setShowQuickPayment(false);
            setSelectedCategory(null);
          }}
        />
      )}
    </div>
  );
};

export default Dashboard;