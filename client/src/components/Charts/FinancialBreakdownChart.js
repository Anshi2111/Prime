import React, { useState, useMemo } from 'react';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip
} from 'recharts';
import { 
  FiToggleLeft, 
  FiToggleRight, 
  FiClock
} from 'react-icons/fi';
import './FinancialBreakdownChart.css';

const FinancialBreakdownChart = ({ 
  expenses = [], 
  fixedExpenses = [], 
  monthlyIncome = 50000,
  className = ""
}) => {
  // Generate default data if none provided
  const defaultExpenses = [
    { name: 'Food & Groceries', amount: 8000 },
    { name: 'Transportation', amount: 3000 },
    { name: 'Entertainment', amount: 2500 },
    { name: 'Shopping', amount: 4000 },
    { name: 'Healthcare', amount: 1500 }
  ];

  const defaultFixedExpenses = [
    { name: 'Rent', amount: 15000 },
    { name: 'Internet & Phone', amount: 1200 },
    { name: 'Insurance', amount: 2000 },
    { name: 'Utilities', amount: 2500 }
  ];

  // Use provided data or fall back to defaults
  const actualExpenses = expenses.length > 0 ? expenses : defaultExpenses;
  const actualFixedExpenses = fixedExpenses.length > 0 ? fixedExpenses : defaultFixedExpenses;

  // State for toggling fixed expenses
  const [includeFixed, setIncludeFixed] = useState(true);

  // Calculate totals
  const variableTotal = useMemo(() => {
    return actualExpenses.reduce((sum, expense) => sum + (expense.amount || 0), 0);
  }, [actualExpenses]);

  const fixedTotal = useMemo(() => {
    return actualFixedExpenses.reduce((sum, expense) => sum + (expense.amount || 0), 0);
  }, [actualFixedExpenses]);

  const totalExpenses = variableTotal + (includeFixed ? fixedTotal : 0);
  const savings = monthlyIncome - totalExpenses;

  // Prepare chart data - single slice showing expenses
  const chartData = useMemo(() => {
    if (totalExpenses === 0) {
      return [
        {
          name: 'No Expenses',
          value: 1,
          fill: '#E5E7EB'
        }
      ];
    }

    return [
      {
        name: 'Expenses',
        value: totalExpenses,
        fill: '#EF4444'
      }
    ];
  }, [totalExpenses]);

  // Custom tooltip
  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const data = payload[0];
      const percentage = monthlyIncome > 0 ? ((data.value / monthlyIncome) * 100).toFixed(0) : 0;
      
      return (
        <div className="custom-tooltip">
          <p className="tooltip-label">{data.payload.name} ({percentage}%)</p>
        </div>
      );
    }
    return null;
  };

  // Format currency
  const formatCurrency = (amount) => {
    return `₹${amount.toLocaleString('en-IN')}`;
  };

  return (
    <div className={`financial-breakdown-chart ${className}`}>
      {/* Header */}
      <div className="chart-header">
        <div className="header-left">
          <FiClock size={20} className="header-icon" />
          <h2 className="chart-title">Fixed vs Variable Expenses Breakdown</h2>
        </div>
        <button
          className={`toggle-button ${includeFixed ? 'active' : 'inactive'}`}
          onClick={() => setIncludeFixed(!includeFixed)}
        >
          {includeFixed ? (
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
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={chartData}
                  cx="50%"
                  cy="50%"
                  outerRadius={120}
                  fill="#8884d8"
                  dataKey="value"
                  stroke="none"
                >
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right Side - Financial Summary */}
        <div className="summary-section">
          <div className="summary-cards">
            <div className="summary-card">
              <div className="card-label">Monthly Income</div>
              <div className="card-value income">{formatCurrency(monthlyIncome)}</div>
            </div>

            <div className="summary-card">
              <div className="card-label">Fixed Expenses</div>
              <div className="card-value fixed">
                {includeFixed ? formatCurrency(fixedTotal) : '₹0'}
              </div>
            </div>

            <div className="summary-card">
              <div className="card-label">Variable Expenses</div>
              <div className="card-value variable">{formatCurrency(variableTotal)}</div>
            </div>

            <div className="summary-card">
              <div className="card-label">Total Expenses</div>
              <div className="card-value expenses">{formatCurrency(totalExpenses)}</div>
            </div>

            <div className="summary-card">
              <div className="card-label">Savings</div>
              <div className={`card-value ${savings >= 0 ? 'positive' : 'negative'}`}>
                {formatCurrency(savings)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FinancialBreakdownChart;