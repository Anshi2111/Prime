import React, { useState, useEffect, useCallback } from 'react';
import { 
  FiTrendingUp, 
  FiBarChart2, 
  FiPieChart,
  FiCalendar,
  FiAlertTriangle,
  FiCheckCircle,
  FiInfo,
  FiToggleLeft,
  FiToggleRight,
  FiDollarSign,
  FiTarget,
  FiClock
} from 'react-icons/fi';
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';
import { useAuth } from '../../contexts/AuthContext';
import { useFinance } from '../../contexts/FinanceContext';
import LoadingSpinner from '../UI/LoadingSpinner';
import IncomeRequired from '../UI/IncomeRequired';
import './Analytics.css';

// Enhanced color palette for categories
const CATEGORY_COLORS = [
  '#FF6B6B', // Coral Red
  '#4ECDC4', // Turquoise
  '#45B7D1', // Sky Blue
  '#96CEB4', // Mint Green
  '#FFEAA7', // Warm Yellow
  '#DDA0DD', // Plum
  '#98D8C8', // Seafoam
  '#F7DC6F', // Golden Yellow
  '#BB8FCE', // Lavender
  '#85C1E9', // Light Blue
  '#F8C471', // Peach
  '#82E0AA', // Light Green
  '#F1948A', // Salmon
  '#AED6F1', // Powder Blue
  '#D7BDE2', // Light Purple
  '#A9DFBF', // Pale Green
  '#F9E79F', // Cream Yellow
  '#D5A6BD', // Dusty Rose
  '#7FB3D3', // Steel Blue
  '#C39BD3'  // Orchid
];

// Function to get enhanced color for category
const getCategoryColor = (category, index) => {
  // Use category's existing color if it's a good one, otherwise assign from palette
  if (category.color && category.color !== '#354A21') {
    return category.color;
  }
  return CATEGORY_COLORS[index % CATEGORY_COLORS.length];
};

const Analytics = () => {
  const { user } = useAuth();
  const { 
    monthlyIncome,
    categories,
    fixedExpenses,
    transactions,
    loading,
    getAnalyticsData
  } = useFinance();
  
  const [selectedPeriod, setSelectedPeriod] = useState('monthly'); // weekly, monthly, yearly
  const [insights, setInsights] = useState([]);
  const [includeFixedIncome, setIncludeFixedIncome] = useState(true);
  const [showFixedCategories, setShowFixedCategories] = useState(true);

  const generateInsights = useCallback((categorySpending, transactions) => {
    const insights = [];
    
    // Check for overspending
    const overspentCategories = categorySpending.filter(cat => cat.isOverspent);
    if (overspentCategories.length > 0) {
      insights.push({
        type: 'warning',
        title: 'Budget Exceeded',
        message: `You've exceeded your budget in ${overspentCategories.length} ${overspentCategories.length === 1 ? 'category' : 'categories'}: ${overspentCategories.map(cat => cat.name).join(', ')}.`,
        icon: FiAlertTriangle
      });
    }
    
    // Check for good spending habits
    const wellManagedCategories = categorySpending.filter(cat => 
      cat.utilization > 0 && cat.utilization <= 80 && !cat.isOverspent
    );
    if (wellManagedCategories.length > 0) {
      insights.push({
        type: 'success',
        title: 'Good Budget Management',
        message: `You're managing ${wellManagedCategories.length} ${wellManagedCategories.length === 1 ? 'category' : 'categories'} well within budget.`,
        icon: FiCheckCircle
      });
    }
    
    // Spending trend analysis
    if (transactions.length > 0) {
      const avgTransaction = transactions.reduce((sum, txn) => sum + txn.amount, 0) / transactions.length;
      const highValueTxns = transactions.filter(txn => txn.amount > avgTransaction * 2);
      
      if (highValueTxns.length > 0) {
        insights.push({
          type: 'info',
          title: 'High-Value Transactions',
          message: `You have ${highValueTxns.length} transactions above ₹${(avgTransaction * 2).toFixed(0)}. Consider reviewing these expenses.`,
          icon: FiInfo
        });
      }
    }
    
    return insights;
  }, []);

  // Generate analytics data from finance context with enhanced colors
  const analyticsData = React.useMemo(() => {
    if (!monthlyIncome || monthlyIncome <= 0 || categories.length === 0) {
      return null;
    }

    try {
      // Get analytics data using the single source of truth
      const data = getAnalyticsData(selectedPeriod);
      
      // Enhance category analytics with better colors
      if (data && data.categoryAnalytics) {
        data.categoryAnalytics = data.categoryAnalytics.map((category, index) => ({
          ...category,
          color: getCategoryColor(category, index)
        }));
        
        // Also enhance fixed and variable analytics
        if (data.fixedAnalytics) {
          data.fixedAnalytics = data.fixedAnalytics.map((category, index) => ({
            ...category,
            color: '#EF4444' // Red for fixed expenses
          }));
        }
        
        if (data.variableAnalytics) {
          data.variableAnalytics = data.variableAnalytics.map((category, index) => ({
            ...category,
            color: getCategoryColor(category, index)
          }));
        }
      }
      
      return data;
    } catch (error) {
      console.error('Failed to generate analytics:', error);
      return null;
    }
  }, [monthlyIncome, categories, transactions, selectedPeriod, getAnalyticsData]);

  // Generate insights
  useEffect(() => {
    if (analyticsData && analyticsData.categoryAnalytics) {
      const generatedInsights = generateInsights(analyticsData.categoryAnalytics, analyticsData.transactions);
      setInsights(generatedInsights);
    }
  }, [analyticsData, generateInsights]);

  // Generate income breakdown data from finance context with enhanced colors
  const incomeBreakdown = React.useMemo(() => {
    if (!monthlyIncome || monthlyIncome <= 0) {
      return {
        pieChartData: [],
        summary: {
          totalIncome: 0,
          monthlySalary: 0,
          fixedExpenses: 0,
          variableExpenses: 0,
          totalExpenses: 0,
          savings: 0,
          includeFixedExpenses: includeFixedIncome
        }
      };
    }

    const totalFixedExpenses = includeFixedIncome ? fixedExpenses.reduce((sum, exp) => sum + exp.allocatedAmount, 0) : 0;
    const totalVariableSpent = categories.reduce((sum, cat) => sum + cat.spentAmount, 0);
    const totalExpenses = totalFixedExpenses + totalVariableSpent;
    const savings = monthlyIncome - totalExpenses;

    // Create enhanced pie chart data with better colors - only show what's included
    const pieChartData = [];
    
    if (includeFixedIncome && totalFixedExpenses > 0) {
      pieChartData.push({
        name: 'Fixed Expenses',
        value: totalFixedExpenses,
        fill: '#EF4444' // Red for fixed
      });
    }
    
    if (totalVariableSpent > 0) {
      pieChartData.push({
        name: 'Variable Expenses',
        value: totalVariableSpent,
        fill: '#3B82F6' // Blue for variable
      });
    }
    
    if (savings > 0) {
      pieChartData.push({
        name: 'Savings',
        value: savings,
        fill: '#10B981' // Green for savings
      });
    }

    return {
      pieChartData,
      summary: {
        totalIncome: monthlyIncome,
        monthlySalary: monthlyIncome,
        fixedExpenses: totalFixedExpenses,
        variableExpenses: totalVariableSpent,
        totalExpenses,
        savings,
        includeFixedExpenses: includeFixedIncome
      }
    };
  }, [monthlyIncome, fixedExpenses, categories, includeFixedIncome]);

  // Check if user has set monthly income
  if (!loading && (!user?.monthlySalary || user.monthlySalary <= 0)) {
    return <IncomeRequired />;
  }

  if (loading) {
    return <LoadingSpinner message="Loading analytics..." />;
  }

  if (!analyticsData) {
    return (
      <div className="analytics-page">
        <div className="analytics-header">
          <h1 className="analytics-title">Analytics</h1>
          <p className="analytics-subtitle">No data available</p>
        </div>
      </div>
    );
  }

  return (
    <div className="analytics-page">
      <div className="analytics-header">
        <div>
          <h1 className="analytics-title">Analytics</h1>
          <p className="analytics-subtitle">
            Insights into your spending patterns
          </p>
        </div>
        
        <div className="period-selector">
          <button
            className={`period-btn ${selectedPeriod === 'weekly' ? 'active' : ''}`}
            onClick={() => setSelectedPeriod('weekly')}
          >
            <FiCalendar size={16} />
            Weekly
          </button>
          <button
            className={`period-btn ${selectedPeriod === 'monthly' ? 'active' : ''}`}
            onClick={() => setSelectedPeriod('monthly')}
          >
            <FiCalendar size={16} />
            Monthly
          </button>
          <button
            className={`period-btn ${selectedPeriod === 'yearly' ? 'active' : ''}`}
            onClick={() => setSelectedPeriod('yearly')}
          >
            <FiCalendar size={16} />
            Yearly
          </button>
        </div>
      </div>

      {/* Insights */}
      {insights.length > 0 && (
        <div className="insights-section">
          <h2 className="section-title">
            <FiInfo size={20} />
            Smart Insights
          </h2>
          <div className="insights-grid">
            {insights.map((insight, index) => (
              <div key={index} className={`insight-card ${insight.type}`}>
                <div className="insight-icon">
                  <insight.icon size={20} />
                </div>
                <div className="insight-content">
                  <h3 className="insight-title">{insight.title}</h3>
                  <p className="insight-message">{insight.message}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Fixed vs Variable Expenses Breakdown */}
      {incomeBreakdown && incomeBreakdown.summary && (
        <div className="financial-breakdown-chart">
          {/* Header */}
          <div className="chart-header">
            <div className="header-left">
              <FiClock size={20} className="header-icon" />
              <h2 className="chart-title">Fixed vs Variable Expenses Breakdown</h2>
            </div>
            <button
              className={`toggle-button ${includeFixedIncome ? 'active' : 'inactive'}`}
              onClick={() => setIncludeFixedIncome(!includeFixedIncome)}
            >
              {includeFixedIncome ? (
                <FiToggleRight size={20} />
              ) : (
                <FiToggleLeft size={20} />
              )}
              Include Fixed Expenses
            </button>
          </div>

          {/* Main Content */}
          <div className="chart-content">
            {/* Left Side - Pie Chart */}
            <div className="chart-section">
              <h3 className="section-title">Complete Financial Overview</h3>
              
              <div className="chart-container">
                {incomeBreakdown.pieChartData && incomeBreakdown.pieChartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={incomeBreakdown.pieChartData}
                        cx="50%"
                        cy="50%"
                        outerRadius={120}
                        fill="#8884d8"
                        dataKey="value"
                        stroke="#ffffff"
                        strokeWidth={2}
                      >
                        {incomeBreakdown.pieChartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.fill} />
                        ))}
                      </Pie>
                      <Tooltip 
                        formatter={(value) => [`₹${value.toLocaleString('en-IN')}`, 'Amount']}
                        contentStyle={{
                          backgroundColor: 'var(--bg-primary)',
                          border: '1px solid var(--border-color)',
                          borderRadius: '8px',
                          boxShadow: 'var(--shadow-lg)'
                        }}
                      />
                      <Legend 
                        wrapperStyle={{
                          paddingTop: '20px'
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="empty-breakdown-state">
                    <div className="empty-breakdown-icon">
                      <FiPieChart size={64} />
                    </div>
                    <h3 className="empty-breakdown-title">No Budget Data Found</h3>
                    <p className="empty-breakdown-description">
                      You haven't set up your budget allocation yet. Start by allocating your monthly income across fixed expenses and variable categories.
                    </p>
                    <div className="empty-breakdown-actions">
                      <a href="/money-allocation" className="btn btn-primary btn-lg">
                        <FiDollarSign size={20} />
                        Set Up Money Allocation
                      </a>
                      <a href="/budget" className="btn btn-secondary btn-lg">
                        <FiTarget size={20} />
                        Budget Planning
                      </a>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right Side - Financial Summary */}
            <div className="summary-section">
              <div className="summary-cards">
                <div className="summary-card">
                  <div className="card-label">Monthly Income</div>
                  <div className="card-value income">₹{(incomeBreakdown.summary.totalIncome || 0).toLocaleString('en-IN')}</div>
                </div>

                {includeFixedIncome && (
                  <div className="summary-card">
                    <div className="card-label">Fixed Expenses</div>
                    <div className="card-value fixed">₹{(incomeBreakdown.summary.fixedExpenses || 0).toLocaleString('en-IN')}</div>
                  </div>
                )}

                <div className="summary-card">
                  <div className="card-label">Variable Expenses</div>
                  <div className="card-value variable">₹{(incomeBreakdown.summary.variableExpenses || 0).toLocaleString('en-IN')}</div>
                </div>

                <div className="summary-card">
                  <div className="card-label">Total Expenses</div>
                  <div className="card-value expenses">₹{(incomeBreakdown.summary.totalExpenses || 0).toLocaleString('en-IN')}</div>
                </div>

                <div className="summary-card">
                  <div className="card-label">Savings</div>
                  <div className={`card-value ${(incomeBreakdown.summary.savings || 0) >= 0 ? 'positive' : 'negative'}`}>
                    ₹{(incomeBreakdown.summary.savings || 0).toLocaleString('en-IN')}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Overview Cards */}
      <div className="analytics-overview">
        <div className="overview-card">
          <div className="overview-icon">
            <FiTrendingUp size={24} />
          </div>
          <div className="overview-content">
            <h3 className="overview-title">Total Spent</h3>
            <p className="overview-value">₹{analyticsData.totalSpent.toFixed(2)}</p>
          </div>
        </div>
        
        <div className="overview-card">
          <div className="overview-icon">
            <FiBarChart2 size={24} />
          </div>
          <div className="overview-content">
            <h3 className="overview-title">Transactions</h3>
            <p className="overview-value">{analyticsData.totalTransactions}</p>
          </div>
        </div>
        
        <div className="overview-card">
          <div className="overview-icon">
            <FiPieChart size={24} />
          </div>
          <div className="overview-content">
            <h3 className="overview-title">Categories</h3>
            <p className="overview-value">{analyticsData.categoryAnalytics.length}</p>
          </div>
        </div>
        
        <div className="overview-card">
          <div className="overview-icon">
            <FiTarget size={24} />
          </div>
          <div className="overview-content">
            <h3 className="overview-title">Budget Usage</h3>
            <p className="overview-value">{analyticsData.budgetUtilization.toFixed(1)}%</p>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="charts-section">
        {/* Category Spending Chart */}
        <div className="chart-container">
          <div className="chart-header">
            <h2 className="chart-title">Spending by Category</h2>
            <button
              className={`toggle-btn ${showFixedCategories ? 'active' : ''}`}
              onClick={() => setShowFixedCategories(!showFixedCategories)}
            >
              {showFixedCategories ? (
                <FiToggleRight size={16} />
              ) : (
                <FiToggleLeft size={16} />
              )}
              Include Fixed
            </button>
          </div>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={analyticsData.categoryAnalytics
                  .filter(cat => cat.spent > 0 && (showFixedCategories || cat.type !== 'fixed'))
                }
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, utilization }) => `${name} (${utilization.toFixed(1)}%)`}
                outerRadius={80}
                fill="#8884d8"
                dataKey="spent"
                stroke="#ffffff"
                strokeWidth={2}
              >
                {analyticsData.categoryAnalytics
                  .filter(cat => cat.spent > 0 && (showFixedCategories || cat.type !== 'fixed'))
                  .map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip 
                formatter={(value) => [`₹${value.toFixed(2)}`, 'Spent']}
                contentStyle={{
                  backgroundColor: 'var(--bg-primary)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '8px',
                  boxShadow: 'var(--shadow-lg)'
                }}
              />
              <Legend 
                wrapperStyle={{
                  paddingTop: '20px'
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Budget vs Spending Chart */}
        <div className="chart-container">
          <div className="chart-header">
            <h2 className="chart-title">Budget vs Actual Spending</h2>
            <button
              className={`toggle-btn ${showFixedCategories ? 'active' : ''}`}
              onClick={() => setShowFixedCategories(!showFixedCategories)}
            >
              {showFixedCategories ? (
                <FiToggleRight size={16} />
              ) : (
                <FiToggleLeft size={16} />
              )}
              Include Fixed
            </button>
          </div>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={analyticsData.categoryAnalytics.filter(cat => showFixedCategories || cat.type !== 'fixed')}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
              <XAxis 
                dataKey="name" 
                stroke="var(--text-secondary)"
                fontSize={12}
                angle={-45}
                textAnchor="end"
                height={80}
              />
              <YAxis 
                stroke="var(--text-secondary)"
                fontSize={12}
                tickFormatter={(value) => `₹${value}`}
              />
              <Tooltip 
                formatter={(value, name) => [`₹${value.toFixed(2)}`, name]}
                contentStyle={{
                  backgroundColor: 'var(--bg-primary)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '8px',
                  boxShadow: 'var(--shadow-lg)'
                }}
              />
              <Legend />
              <Bar 
                dataKey="allocated" 
                fill="#94A3B8" 
                name="Budget Allocated"
                radius={[2, 2, 0, 0]}
              />
              <Bar 
                dataKey="spent" 
                name="Amount Spent"
                radius={[2, 2, 0, 0]}
              >
                {analyticsData.categoryAnalytics
                  .filter(cat => showFixedCategories || cat.type !== 'fixed')
                  .map((entry, index) => (
                  <Cell key={`spent-cell-${index}`} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Category Performance */}
      <div className="category-performance">
        <div className="section-header">
          <h2 className="section-title">
            <FiTarget size={20} />
            Category Performance
          </h2>
          <button
            className={`toggle-btn ${showFixedCategories ? 'active' : ''}`}
            onClick={() => setShowFixedCategories(!showFixedCategories)}
          >
            {showFixedCategories ? (
              <FiToggleRight size={16} />
            ) : (
              <FiToggleLeft size={16} />
            )}
            Show Fixed Categories
          </button>
        </div>
        <div className="performance-list">
          {analyticsData.categoryAnalytics
            .filter(category => showFixedCategories || category.type !== 'fixed')
            .map((category, index) => (
            <div key={category.id} className="performance-item">
              <div className="performance-header">
                <div className="category-info">
                  <div 
                    className="category-color"
                    style={{ backgroundColor: category.color }}
                  />
                  <div className="category-details">
                    <span className="category-name">{category.name}</span>
                    <span className={`category-type-badge ${category.type}`}>
                      {category.type === 'fixed' ? 'Fixed' : 'Variable'}
                    </span>
                  </div>
                </div>
                <div className="performance-stats">
                  <span className="spent-amount">₹{category.spent.toFixed(2)}</span>
                  <span className="budget-amount">/ ₹{category.allocated.toFixed(2)}</span>
                </div>
              </div>
              
              <div className="progress-bar">
                <div 
                  className={`progress-fill ${category.isOverspent ? 'overspent' : ''}`}
                  style={{ 
                    width: `${Math.min(category.utilization, 100)}%`,
                    backgroundColor: category.isOverspent ? '#EF4444' : category.color,
                    boxShadow: category.isOverspent ? '0 0 8px rgba(239, 68, 68, 0.3)' : `0 0 8px ${category.color}33`
                  }}
                />
              </div>
              
              <div className="performance-details">
                <div className="performance-left">
                  <span className={`percentage ${category.isOverspent ? 'overspent' : ''}`}>
                    {category.utilization.toFixed(1)}% used
                  </span>
                  <span className="remaining-amount">
                    ₹{category.remaining.toFixed(2)} remaining
                  </span>
                </div>
                <div className="performance-right">
                  <span className="transaction-count">
                    <FiBarChart2 size={14} />
                    {category.transactionCount} transactions
                  </span>
                  {category.isOverspent && (
                    <span className="overspent-indicator">
                      <FiAlertTriangle size={14} />
                      Over Budget
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Analytics;