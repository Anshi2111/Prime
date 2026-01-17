import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { 
  FiTrendingUp, 
  FiTrendingDown, 
  FiBarChart2, 
  FiPieChart,
  FiCalendar,
  FiAlertTriangle,
  FiCheckCircle,
  FiInfo
} from 'react-icons/fi';
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';
import { format, subDays, subWeeks, subMonths, startOfWeek, startOfMonth, startOfYear } from 'date-fns';
import { useAuth } from '../../contexts/AuthContext';
import LoadingSpinner from '../UI/LoadingSpinner';
import IncomeRequired from '../UI/IncomeRequired';
import './Analytics.css';

const Analytics = () => {
  const { user } = useAuth();
  const [analytics, setAnalytics] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPeriod, setSelectedPeriod] = useState('monthly'); // weekly, monthly, yearly
  const [insights, setInsights] = useState([]);

  useEffect(() => {
    if (user?.monthlySalary > 0) {
      fetchAnalyticsData();
    } else {
      setLoading(false);
    }
  }, [user, selectedPeriod]);

  // Check if user has set monthly income
  if (!loading && (!user?.monthlySalary || user.monthlySalary <= 0)) {
    return <IncomeRequired />;
  }

  const fetchAnalyticsData = async () => {
    try {
      setLoading(true);
      const [categoriesRes, transactionsRes] = await Promise.all([
        axios.get('/api/categories'),
        axios.get(`/api/transactions?period=${selectedPeriod}&limit=1000`)
      ]);

      setCategories(categoriesRes.data.categories);
      setTransactions(transactionsRes.data.transactions);
      
      // Generate analytics and insights
      generateAnalytics(categoriesRes.data.categories, transactionsRes.data.transactions);
    } catch (error) {
      console.error('Failed to fetch analytics data:', error);
      toast.error('Failed to load analytics data');
    } finally {
      setLoading(false);
    }
  };

  const generateAnalytics = (cats, txns) => {
    const now = new Date();
    let periodStart;
    
    switch (selectedPeriod) {
      case 'weekly':
        periodStart = startOfWeek(subWeeks(now, 4));
        break;
      case 'yearly':
        periodStart = startOfYear(subMonths(now, 12));
        break;
      default: // monthly
        periodStart = startOfMonth(subMonths(now, 6));
    }

    // Filter transactions for the selected period
    const periodTransactions = txns.filter(txn => 
      new Date(txn.created_at) >= periodStart && txn.status === 'user-confirmed'
    );

    // Calculate spending by category
    const categorySpending = cats.map(category => {
      const categoryTxns = periodTransactions.filter(txn => txn.category_id === category.id);
      const totalSpent = categoryTxns.reduce((sum, txn) => sum + txn.amount, 0);
      const budgetAmount = category.allocation_type === 'percentage' 
        ? (user.monthlySalary * category.allocation_percentage) / 100
        : category.fixed_amount;
      
      return {
        id: category.id,
        name: category.name,
        color: category.color,
        spent: totalSpent,
        budget: budgetAmount,
        percentage: budgetAmount > 0 ? (totalSpent / budgetAmount) * 100 : 0,
        isOverspent: totalSpent > budgetAmount,
        transactions: categoryTxns.length
      };
    });

    // Generate spending trend data
    const trendData = generateTrendData(periodTransactions, selectedPeriod);
    
    // Generate insights
    const generatedInsights = generateInsights(categorySpending, periodTransactions);

    setAnalytics({
      categorySpending,
      trendData,
      totalSpent: periodTransactions.reduce((sum, txn) => sum + txn.amount, 0),
      totalTransactions: periodTransactions.length,
      averageTransaction: periodTransactions.length > 0 
        ? periodTransactions.reduce((sum, txn) => sum + txn.amount, 0) / periodTransactions.length 
        : 0
    });

    setInsights(generatedInsights);
  };

  const generateTrendData = (txns, period) => {
    const now = new Date();
    const data = [];
    
    if (period === 'weekly') {
      // Last 8 weeks
      for (let i = 7; i >= 0; i--) {
        const weekStart = startOfWeek(subWeeks(now, i));
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekEnd.getDate() + 6);
        
        const weekTxns = txns.filter(txn => {
          const txnDate = new Date(txn.created_at);
          return txnDate >= weekStart && txnDate <= weekEnd;
        });
        
        data.push({
          period: format(weekStart, 'MMM dd'),
          spending: weekTxns.reduce((sum, txn) => sum + txn.amount, 0),
          transactions: weekTxns.length
        });
      }
    } else if (period === 'yearly') {
      // Last 12 months
      for (let i = 11; i >= 0; i--) {
        const monthStart = startOfMonth(subMonths(now, i));
        const monthEnd = new Date(monthStart);
        monthEnd.setMonth(monthEnd.getMonth() + 1);
        monthEnd.setDate(0);
        
        const monthTxns = txns.filter(txn => {
          const txnDate = new Date(txn.created_at);
          return txnDate >= monthStart && txnDate <= monthEnd;
        });
        
        data.push({
          period: format(monthStart, 'MMM yyyy'),
          spending: monthTxns.reduce((sum, txn) => sum + txn.amount, 0),
          transactions: monthTxns.length
        });
      }
    } else {
      // Last 6 months (default)
      for (let i = 5; i >= 0; i--) {
        const monthStart = startOfMonth(subMonths(now, i));
        const monthEnd = new Date(monthStart);
        monthEnd.setMonth(monthEnd.getMonth() + 1);
        monthEnd.setDate(0);
        
        const monthTxns = txns.filter(txn => {
          const txnDate = new Date(txn.created_at);
          return txnDate >= monthStart && txnDate <= monthEnd;
        });
        
        data.push({
          period: format(monthStart, 'MMM yyyy'),
          spending: monthTxns.reduce((sum, txn) => sum + txn.amount, 0),
          transactions: monthTxns.length
        });
      }
    }
    
    return data;
  };

  const generateInsights = (categorySpending, txns) => {
    const insights = [];
    
    // Check for overspending categories
    const overspentCategories = categorySpending.filter(cat => cat.isOverspent && cat.spent > 0);
    overspentCategories.forEach(category => {
      const excess = category.spent - category.budget;
      insights.push({
        type: 'warning',
        icon: FiAlertTriangle,
        title: `${category.name} Over Budget`,
        message: `Exceeded budget by ₹${excess.toLocaleString('en-IN')} (${(category.percentage - 100).toFixed(1)}% over)`,
        suggestion: `Consider reducing ${category.name} expenses or increasing the budget allocation.`
      });
    });

    // Check for categories within budget
    const withinBudgetCategories = categorySpending.filter(cat => !cat.isOverspent && cat.spent > 0);
    if (withinBudgetCategories.length > 0) {
      const bestCategory = withinBudgetCategories.reduce((best, cat) => 
        cat.percentage < best.percentage ? cat : best
      );
      insights.push({
        type: 'success',
        icon: FiCheckCircle,
        title: `${bestCategory.name} Well Managed`,
        message: `Only used ${bestCategory.percentage.toFixed(1)}% of budget (₹${bestCategory.spent.toLocaleString('en-IN')} of ₹${bestCategory.budget.toLocaleString('en-IN')})`,
        suggestion: `Great job managing your ${bestCategory.name} expenses!`
      });
    }

    // Spending trend analysis
    if (analytics?.trendData && analytics.trendData.length >= 2) {
      const recent = analytics.trendData[analytics.trendData.length - 1];
      const previous = analytics.trendData[analytics.trendData.length - 2];
      const change = recent.spending - previous.spending;
      const changePercent = previous.spending > 0 ? (change / previous.spending) * 100 : 0;

      if (Math.abs(changePercent) > 10) {
        insights.push({
          type: change > 0 ? 'warning' : 'info',
          icon: change > 0 ? FiTrendingUp : FiTrendingDown,
          title: `Spending ${change > 0 ? 'Increased' : 'Decreased'}`,
          message: `${Math.abs(changePercent).toFixed(1)}% ${change > 0 ? 'increase' : 'decrease'} from last period (₹${Math.abs(change).toLocaleString('en-IN')})`,
          suggestion: change > 0 
            ? 'Monitor your expenses closely to stay within budget.'
            : 'Good job reducing your expenses!'
        });
      }
    }

    // No spending categories
    const noSpendingCategories = categorySpending.filter(cat => cat.spent === 0);
    if (noSpendingCategories.length > 0) {
      insights.push({
        type: 'info',
        icon: FiInfo,
        title: 'Unused Categories',
        message: `${noSpendingCategories.length} categories have no spending: ${noSpendingCategories.map(cat => cat.name).join(', ')}`,
        suggestion: 'Consider reallocating unused budget to categories you use more frequently.'
      });
    }

    return insights;
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="chart-tooltip">
          <p className="tooltip-label">{label}</p>
          {payload.map((entry, index) => (
            <p key={index} className="tooltip-value" style={{ color: entry.color }}>
              {entry.name}: {formatCurrency(entry.value)}
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  if (loading) {
    return <LoadingSpinner />;
  }

  return (
    <div className="analytics">
      <div className="analytics-header">
        <div>
          <h1 className="analytics-title">Analytics</h1>
          <p className="analytics-subtitle">
            Insights into your spending patterns and budget performance
          </p>
        </div>
      </div>

      {/* Period Toggle */}
      <div className="period-toggle">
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

      {analytics && (
        <>
          {/* Summary Cards */}
          <div className="analytics-summary">
            <div className="summary-card">
              <div className="summary-icon">
                <FiTrendingUp />
              </div>
              <div className="summary-content">
                <div className="summary-value">{formatCurrency(analytics.totalSpent)}</div>
                <div className="summary-label">Total Spent</div>
              </div>
            </div>

            <div className="summary-card">
              <div className="summary-icon">
                <FiBarChart2 />
              </div>
              <div className="summary-content">
                <div className="summary-value">{analytics.totalTransactions}</div>
                <div className="summary-label">Transactions</div>
              </div>
            </div>

            <div className="summary-card">
              <div className="summary-icon">
                <FiPieChart />
              </div>
              <div className="summary-content">
                <div className="summary-value">{formatCurrency(analytics.averageTransaction)}</div>
                <div className="summary-label">Avg Transaction</div>
              </div>
            </div>
          </div>

          {/* Charts Section */}
          <div className="charts-section">
            {/* Spending Distribution Pie Chart */}
            <div className="chart-container">
              <h3 className="chart-title">Spending Distribution by Category</h3>
              <div className="chart-wrapper">
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={analytics.categorySpending.filter(cat => cat.spent > 0)}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, percentage }) => `${name} ${percentage.toFixed(1)}%`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="spent"
                    >
                      {analytics.categorySpending.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => formatCurrency(value)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Budget vs Actual Bar Chart */}
            <div className="chart-container">
              <h3 className="chart-title">Budget vs Actual Spending</h3>
              <div className="chart-wrapper">
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={analytics.categorySpending}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis tickFormatter={(value) => `₹${(value/1000).toFixed(0)}k`} />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend />
                    <Bar dataKey="budget" fill="#354A21" name="Budget" />
                    <Bar dataKey="spent" fill="#EF4444" name="Spent" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Spending Trend Line Chart */}
            <div className="chart-container full-width">
              <h3 className="chart-title">Spending Trend Over Time</h3>
              <div className="chart-wrapper">
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={analytics.trendData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="period" />
                    <YAxis tickFormatter={(value) => `₹${(value/1000).toFixed(0)}k`} />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend />
                    <Line 
                      type="monotone" 
                      dataKey="spending" 
                      stroke="#354A21" 
                      strokeWidth={3}
                      name="Spending"
                      dot={{ fill: '#354A21', strokeWidth: 2, r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Insights Section */}
          {insights.length > 0 && (
            <div className="insights-section">
              <h3 className="section-title">Smart Insights</h3>
              <div className="insights-list">
                {insights.map((insight, index) => (
                  <div key={index} className={`insight-card ${insight.type}`}>
                    <div className="insight-icon">
                      <insight.icon size={20} />
                    </div>
                    <div className="insight-content">
                      <h4 className="insight-title">{insight.title}</h4>
                      <p className="insight-message">{insight.message}</p>
                      <p className="insight-suggestion">{insight.suggestion}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Category-wise Detailed Analytics */}
          <div className="category-analytics">
            <h3 className="section-title">Category Performance</h3>
            <div className="category-cards">
              {analytics.categorySpending.map(category => (
                <div key={category.id} className="category-card">
                  <div className="category-header">
                    <div 
                      className="category-color"
                      style={{ backgroundColor: category.color }}
                    />
                    <div className="category-info">
                      <h4 className="category-name">{category.name}</h4>
                      <div className={`category-status ${category.isOverspent ? 'overspent' : 'within-budget'}`}>
                        {category.isOverspent ? 'Over Budget' : 'Within Budget'}
                      </div>
                    </div>
                  </div>
                  
                  <div className="category-metrics">
                    <div className="metric">
                      <span className="metric-label">Spent</span>
                      <span className="metric-value">{formatCurrency(category.spent)}</span>
                    </div>
                    <div className="metric">
                      <span className="metric-label">Budget</span>
                      <span className="metric-value">{formatCurrency(category.budget)}</span>
                    </div>
                    <div className="metric">
                      <span className="metric-label">Usage</span>
                      <span className={`metric-value ${category.isOverspent ? 'overspent' : ''}`}>
                        {category.percentage.toFixed(1)}%
                      </span>
                    </div>
                    <div className="metric">
                      <span className="metric-label">Transactions</span>
                      <span className="metric-value">{category.transactions}</span>
                    </div>
                  </div>

                  <div className="category-progress">
                    <div className="progress-bar">
                      <div 
                        className={`progress-fill ${category.isOverspent ? 'overspent' : ''}`}
                        style={{ width: `${Math.min(category.percentage, 100)}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {!analytics && !loading && (
        <div className="empty-state">
          <div className="empty-icon">
            <FiBarChart2 size={64} />
          </div>
          <h3 className="empty-title">No Analytics Data</h3>
          <p className="empty-description">
            Start making payments to see your spending analytics and insights
          </p>
        </div>
      )}
    </div>
  );
};

export default Analytics;