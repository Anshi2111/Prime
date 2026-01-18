import React, { useState, useEffect, useMemo } from 'react';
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
  FiPieChart
} from 'react-icons/fi';
import './ExpensePieChart.css';

const ExpensePieChart = ({ 
  expenses, 
  fixedExpenses, 
  title = "Expense Breakdown",
  showIndividualCategories = false,
  onCategoryToggle = null,
  className = ""
}) => {
  // Generate default data if none provided
  const defaultExpenses = [
    { name: 'Food & Groceries', amount: 8000, color: '#F59E0B', hoverColor: '#D97706' },
    { name: 'Transportation', amount: 3000, color: '#8B5CF6', hoverColor: '#7C3AED' },
    { name: 'Entertainment', amount: 2500, color: '#EF4444', hoverColor: '#DC2626' },
    { name: 'Shopping', amount: 4000, color: '#10B981', hoverColor: '#059669' },
    { name: 'Healthcare', amount: 1500, color: '#F97316', hoverColor: '#EA580C' },
  ];

  const defaultFixedExpenses = [
    { name: 'Rent', amount: 15000, color: '#EF4444', hoverColor: '#DC2626' },
    { name: 'Internet & Phone', amount: 1200, color: '#DC2626', hoverColor: '#B91C1C' },
    { name: 'Insurance', amount: 2000, color: '#B91C1C', hoverColor: '#991B1B' },
    { name: 'Utilities', amount: 2500, color: '#991B1B', hoverColor: '#7F1D1D' },
  ];

  // Use provided data or fall back to defaults
  const actualExpenses = expenses && expenses.length > 0 ? expenses : defaultExpenses;
  const actualFixedExpenses = fixedExpenses && fixedExpenses.length > 0 ? fixedExpenses : defaultFixedExpenses;
  // State for toggling categories
  const [includeVariable, setIncludeVariable] = useState(true);
  const [includeFixed, setIncludeFixed] = useState(true);
  const [individualToggles, setIndividualToggles] = useState({});

  // Initialize individual toggles when data changes
  useEffect(() => {
    const initialToggles = {};
    
    if (showIndividualCategories) {
      actualExpenses.forEach(expense => {
        initialToggles[`variable_${expense.name}`] = true;
      });
      actualFixedExpenses.forEach(expense => {
        initialToggles[`fixed_${expense.name}`] = true;
      });
    }
    
    setIndividualToggles(initialToggles);
  }, [actualExpenses, actualFixedExpenses, showIndividualCategories]);

  // Calculate totals
  const variableTotal = useMemo(() => {
    return actualExpenses.reduce((sum, expense) => sum + (expense.amount || 0), 0);
  }, [actualExpenses]);

  const fixedTotal = useMemo(() => {
    return actualFixedExpenses.reduce((sum, expense) => sum + (expense.amount || 0), 0);
  }, [actualFixedExpenses]);

  // Prepare chart data for recharts
  const chartData = useMemo(() => {
    const data = [];

    if (showIndividualCategories) {
      // Show individual categories
      if (includeVariable) {
        actualExpenses.forEach(expense => {
          const toggleKey = `variable_${expense.name}`;
          if (individualToggles[toggleKey] !== false) {
            data.push({
              name: `${expense.name} (Variable)`,
              value: expense.amount || 0,
              fill: expense.color || '#F59E0B',
              category: 'variable',
              originalName: expense.name
            });
          }
        });
      }

      if (includeFixed) {
        actualFixedExpenses.forEach(expense => {
          const toggleKey = `fixed_${expense.name}`;
          if (individualToggles[toggleKey] !== false) {
            data.push({
              name: `${expense.name} (Fixed)`,
              value: expense.amount || 0,
              fill: expense.color || '#EF4444',
              category: 'fixed',
              originalName: expense.name
            });
          }
        });
      }
    } else {
      // Show aggregated categories
      if (includeVariable && variableTotal > 0) {
        data.push({
          name: 'Variable Expenses',
          value: variableTotal,
          fill: '#F59E0B',
          category: 'variable'
        });
      }

      if (includeFixed && fixedTotal > 0) {
        data.push({
          name: 'Fixed Expenses',
          value: fixedTotal,
          fill: '#EF4444',
          category: 'fixed'
        });
      }
    }

    // Handle empty data case
    if (data.length === 0 || data.every(item => item.value === 0)) {
      data.push({
        name: 'No Data Available',
        value: 1,
        fill: '#E5E7EB',
        category: 'empty'
      });
    }

    return data;
  }, [
    actualExpenses, 
    actualFixedExpenses, 
    includeVariable, 
    includeFixed, 
    variableTotal, 
    fixedTotal,
    showIndividualCategories,
    individualToggles
  ]);

  // Custom tooltip
  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const data = payload[0];
      const total = chartData.reduce((sum, item) => sum + item.value, 0);
      const percentage = total > 0 ? ((data.value / total) * 100).toFixed(1) : 0;
      
      return (
        <div className="custom-tooltip">
          <p className="tooltip-label">{data.payload.name}</p>
          <p className="tooltip-value">
            {formatCurrency(data.value)} ({percentage}%)
          </p>
        </div>
      );
    }
    return null;
  };

  // Custom label function
  const renderCustomLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent }) => {
    if (percent < 0.05) return null; // Don't show labels for slices less than 5%
    
    const RADIAN = Math.PI / 180;
    const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
    const x = cx + radius * Math.cos(-midAngle * RADIAN);
    const y = cy + radius * Math.sin(-midAngle * RADIAN);

    return (
      <text 
        x={x} 
        y={y} 
        fill="white" 
        textAnchor={x > cx ? 'start' : 'end'} 
        dominantBaseline="central"
        fontSize="12"
        fontWeight="600"
      >
        {`${(percent * 100).toFixed(0)}%`}
      </text>
    );
  };

  // Handle toggle functions
  const handleVariableToggle = () => {
    const newValue = !includeVariable;
    setIncludeVariable(newValue);
    if (onCategoryToggle) {
      onCategoryToggle('variable', newValue);
    }
  };

  const handleFixedToggle = () => {
    const newValue = !includeFixed;
    setIncludeFixed(newValue);
    if (onCategoryToggle) {
      onCategoryToggle('fixed', newValue);
    }
  };

  const handleIndividualToggle = (category, type) => {
    const toggleKey = `${type}_${category}`;
    const newValue = !individualToggles[toggleKey];
    
    setIndividualToggles(prev => ({
      ...prev,
      [toggleKey]: newValue
    }));

    if (onCategoryToggle) {
      onCategoryToggle(toggleKey, newValue);
    }
  };

  // Format currency
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  return (
    <div className={`expense-pie-chart ${className}`}>
      {/* Header with title and summary */}
      <div className="chart-header">
        <div className="chart-title-section">
          <h3 className="chart-title">
            <FiPieChart size={20} />
            {title}
          </h3>
          <div className="chart-summary">
            <span className="total-amount">
              Total: {formatCurrency((includeVariable ? variableTotal : 0) + (includeFixed ? fixedTotal : 0))}
            </span>
          </div>
        </div>
      </div>

      {/* Toggle Controls */}
      <div className="chart-controls">
        <div className="main-toggles">
          <button
            className={`toggle-btn ${includeVariable ? 'active' : 'inactive'}`}
            onClick={handleVariableToggle}
            disabled={!includeVariable && !includeFixed}
          >
            {includeVariable ? (
              <FiToggleRight size={20} />
            ) : (
              <FiToggleLeft size={20} />
            )}
            <FiPieChart size={16} />
            <span>Variable Expenses</span>
            <span className="toggle-amount">
              {formatCurrency(variableTotal)}
            </span>
          </button>

          <button
            className={`toggle-btn ${includeFixed ? 'active' : 'inactive'}`}
            onClick={handleFixedToggle}
            disabled={!includeVariable && !includeFixed}
          >
            {includeFixed ? (
              <FiToggleRight size={20} />
            ) : (
              <FiToggleLeft size={20} />
            )}
            <FiPieChart size={16} />
            <span>Fixed Expenses</span>
            <span className="toggle-amount">
              {formatCurrency(fixedTotal)}
            </span>
          </button>
        </div>

        {/* Individual category toggles (if enabled) */}
        {showIndividualCategories && (
          <div className="individual-toggles">
            <h4 className="toggles-title">Individual Categories</h4>
            
            {includeVariable && actualExpenses.length > 0 && (
              <div className="category-group">
                <h5 className="group-title">
                  <FiPieChart size={14} />
                  Variable Categories
                </h5>
                <div className="toggle-grid">
                  {actualExpenses.map((expense) => {
                    const toggleKey = `variable_${expense.name}`;
                    const isActive = individualToggles[toggleKey] !== false;
                    
                    return (
                      <button
                        key={toggleKey}
                        className={`mini-toggle ${isActive ? 'active' : 'inactive'}`}
                        onClick={() => handleIndividualToggle(expense.name, 'variable')}
                      >
                        {isActive ? (
                          <FiToggleRight size={16} />
                        ) : (
                          <FiToggleLeft size={16} />
                        )}
                        <span className="category-name">{expense.name}</span>
                        <span className="category-amount">
                          {formatCurrency(expense.amount || 0)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {includeFixed && actualFixedExpenses.length > 0 && (
              <div className="category-group">
                <h5 className="group-title">
                  <FiPieChart size={14} />
                  Fixed Categories
                </h5>
                <div className="toggle-grid">
                  {actualFixedExpenses.map((expense) => {
                    const toggleKey = `fixed_${expense.name}`;
                    const isActive = individualToggles[toggleKey] !== false;
                    
                    return (
                      <button
                        key={toggleKey}
                        className={`mini-toggle ${isActive ? 'active' : 'inactive'}`}
                        onClick={() => handleIndividualToggle(expense.name, 'fixed')}
                      >
                        {isActive ? (
                          <FiToggleRight size={16} />
                        ) : (
                          <FiToggleLeft size={16} />
                        )}
                        <span className="category-name">{expense.name}</span>
                        <span className="category-amount">
                          {formatCurrency(expense.amount || 0)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Chart Container */}
      <div className="chart-container">
        <div className="chart-wrapper">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={renderCustomLabel}
                outerRadius={120}
                fill="#8884d8"
                dataKey="value"
                animationBegin={0}
                animationDuration={800}
              >
                {chartData.map((entry, index) => (
                  <Cell 
                    key={`cell-${index}`} 
                    fill={entry.fill}
                    stroke="#FFFFFF"
                    strokeWidth={2}
                  />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Chart Statistics */}
      <div className="chart-stats">
        <div className="stat-item">
          <span className="stat-label">Variable Expenses</span>
          <span className={`stat-value ${includeVariable ? 'active' : 'inactive'}`}>
            {includeVariable ? formatCurrency(variableTotal) : '₹0'}
          </span>
        </div>
        <div className="stat-item">
          <span className="stat-label">Fixed Expenses</span>
          <span className={`stat-value ${includeFixed ? 'active' : 'inactive'}`}>
            {includeFixed ? formatCurrency(fixedTotal) : '₹0'}
          </span>
        </div>
        <div className="stat-item total">
          <span className="stat-label">Total Expenses</span>
          <span className="stat-value">
            {formatCurrency((includeVariable ? variableTotal : 0) + (includeFixed ? fixedTotal : 0))}
          </span>
        </div>
      </div>
    </div>
  );
};

export default ExpensePieChart;