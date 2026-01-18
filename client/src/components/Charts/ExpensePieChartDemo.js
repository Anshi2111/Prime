import React, { useState } from 'react';
import ExpensePieChart from './ExpensePieChart';
import DefaultExpensePieChart from './DefaultExpensePieChart';
import FinancialBreakdownChart from './FinancialBreakdownChart';
import DefaultFinancialChart from './DefaultFinancialChart';
import { FiRefreshCw, FiSettings, FiEye, FiZap, FiTrendingUp } from 'react-icons/fi';

const ExpensePieChartDemo = () => {
  // Sample data
  const [expenses] = useState([
    { name: 'Food & Groceries', amount: 8000, color: '#F59E0B', hoverColor: '#D97706' },
    { name: 'Transportation', amount: 3000, color: '#8B5CF6', hoverColor: '#7C3AED' },
    { name: 'Entertainment', amount: 2500, color: '#EF4444', hoverColor: '#DC2626' },
    { name: 'Shopping', amount: 4000, color: '#10B981', hoverColor: '#059669' },
    { name: 'Healthcare', amount: 1500, color: '#F97316', hoverColor: '#EA580C' },
  ]);

  const [fixedExpenses] = useState([
    { name: 'Rent', amount: 15000, color: '#EF4444', hoverColor: '#DC2626' },
    { name: 'Internet & Phone', amount: 1200, color: '#DC2626', hoverColor: '#B91C1C' },
    { name: 'Insurance', amount: 2000, color: '#B91C1C', hoverColor: '#991B1B' },
    { name: 'Utilities', amount: 2500, color: '#991B1B', hoverColor: '#7F1D1D' },
  ]);

  const [showIndividualCategories, setShowIndividualCategories] = useState(false);
  const [chartTitle, setChartTitle] = useState('Monthly Expense Breakdown');

  // Handle category toggle callback
  const handleCategoryToggle = (category, isEnabled) => {
    console.log(`Category ${category} is now ${isEnabled ? 'enabled' : 'disabled'}`);
  };

  // Generate random data for demo
  const generateRandomData = () => {
    const randomExpenses = expenses.map(expense => ({
      ...expense,
      amount: Math.floor(Math.random() * 10000) + 1000
    }));
    
    const randomFixed = fixedExpenses.map(expense => ({
      ...expense,
      amount: Math.floor(Math.random() * 20000) + 5000
    }));

    return { randomExpenses, randomFixed };
  };

  const [currentExpenses, setCurrentExpenses] = useState(expenses);
  const [currentFixedExpenses, setCurrentFixedExpenses] = useState(fixedExpenses);

  const handleRefreshData = () => {
    const { randomExpenses, randomFixed } = generateRandomData();
    setCurrentExpenses(randomExpenses);
    setCurrentFixedExpenses(randomFixed);
  };

  return (
    <div style={{ padding: '20px', maxWidth: '1200px', margin: '0 auto' }}>
      <div style={{ marginBottom: '30px' }}>
        <h1 style={{ 
          fontSize: '28px', 
          fontWeight: 'bold', 
          color: '#111827', 
          marginBottom: '8px' 
        }}>
          Expense Pie Chart Demo
        </h1>
        <p style={{ 
          color: '#6B7280', 
          fontSize: '16px', 
          marginBottom: '20px' 
        }}>
          Interactive pie chart component with toggle controls and hover effects
        </p>

        {/* Demo Controls */}
        <div style={{ 
          display: 'flex', 
          gap: '12px', 
          marginBottom: '20px',
          flexWrap: 'wrap'
        }}>
          <button
            onClick={handleRefreshData}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 16px',
              background: '#3B82F6',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: '500'
            }}
          >
            <FiRefreshCw size={16} />
            Refresh Data
          </button>

          <button
            onClick={() => setShowIndividualCategories(!showIndividualCategories)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 16px',
              background: showIndividualCategories ? '#10B981' : '#6B7280',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: '500'
            }}
          >
            <FiEye size={16} />
            {showIndividualCategories ? 'Hide' : 'Show'} Individual Categories
          </button>

          <input
            type="text"
            value={chartTitle}
            onChange={(e) => setChartTitle(e.target.value)}
            placeholder="Chart Title"
            style={{
              padding: '10px 12px',
              border: '1px solid #D1D5DB',
              borderRadius: '8px',
              fontSize: '14px',
              minWidth: '200px'
            }}
          />
        </div>
      </div>

      {/* Chart Examples */}
      <div style={{ 
        display: 'grid', 
        gap: '30px',
        gridTemplateColumns: '1fr'
      }}>
        {/* New Design - Matches Screenshot */}
        <div>
          <h3 style={{ 
            fontSize: '20px', 
            fontWeight: 'bold', 
            color: '#111827', 
            marginBottom: '10px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <FiTrendingUp size={20} style={{ color: '#3B82F6' }} />
            Financial Breakdown (Matches Your Design)
          </h3>
          <p style={{ 
            color: '#6B7280', 
            fontSize: '14px', 
            marginBottom: '15px' 
          }}>
            Exact replica of the design you showed - pie chart on left, summary cards on right
          </p>
          <DefaultFinancialChart monthlyIncome={50000} />
        </div>

        {/* Original Zero Setup Chart */}
        <div>
          <h3 style={{ 
            fontSize: '18px', 
            fontWeight: 'bold', 
            color: '#111827', 
            marginBottom: '10px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <FiZap size={18} style={{ color: '#F59E0B' }} />
            Original Zero Setup Chart
          </h3>
          <p style={{ 
            color: '#6B7280', 
            fontSize: '14px', 
            marginBottom: '15px' 
          }}>
            Previous design with full feature set
          </p>
          <DefaultExpensePieChart />
        </div>

        {/* Custom Data Chart */}
        {showIndividualCategories && (
          <ExpensePieChart
            expenses={currentExpenses}
            fixedExpenses={currentFixedExpenses}
            title={chartTitle}
            onCategoryToggle={handleCategoryToggle}
          />
        )}
      </div>

      {/* Usage Instructions */}
      <div style={{ 
        marginTop: '40px', 
        padding: '20px', 
        background: '#F9FAFB', 
        borderRadius: '12px',
        border: '1px solid #E5E7EB'
      }}>
        <h2 style={{ 
          fontSize: '20px', 
          fontWeight: 'bold', 
          color: '#111827', 
          marginBottom: '16px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          <FiSettings size={20} />
          Usage Instructions
        </h2>
        
        <div style={{ color: '#374151', lineHeight: '1.6' }}>
          <h3 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '8px' }}>
            New Design Usage (Matches Your Screenshot):
          </h3>
          <pre style={{ 
            background: '#1F2937', 
            color: '#F9FAFB', 
            padding: '16px', 
            borderRadius: '8px',
            overflow: 'auto',
            fontSize: '14px',
            marginBottom: '16px'
          }}>
{`// Exact replica of your design
import DefaultFinancialChart from './components/Charts/DefaultFinancialChart';

<DefaultFinancialChart monthlyIncome={50000} />

// Or with custom income
<DefaultFinancialChart monthlyIncome={75000} />

// Or use the full component
import FinancialBreakdownChart from './components/Charts/FinancialBreakdownChart';

<FinancialBreakdownChart
  expenses={variableExpenses}
  fixedExpenses={fixedExpenses}
  monthlyIncome={monthlyIncome}
/>`}
          </pre>

          <h3 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '8px' }}>
            Super Simple Usage (Zero Setup):
          </h3>
          <pre style={{ 
            background: '#1F2937', 
            color: '#F9FAFB', 
            padding: '16px', 
            borderRadius: '8px',
            overflow: 'auto',
            fontSize: '14px',
            marginBottom: '16px'
          }}>
{`// Just import and use - no data needed!
import DefaultExpensePieChart from './components/Charts/DefaultExpensePieChart';

<DefaultExpensePieChart />

// Or with custom title
<DefaultExpensePieChart 
  title="My Expenses" 
  showIndividualCategories={true} 
/>`}
          </pre>

          <h3 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '8px' }}>
            Basic Usage:
          </h3>
          <pre style={{ 
            background: '#1F2937', 
            color: '#F9FAFB', 
            padding: '16px', 
            borderRadius: '8px',
            overflow: 'auto',
            fontSize: '14px',
            marginBottom: '16px'
          }}>
{`// With your own data
import ExpensePieChart from './components/Charts/ExpensePieChart';

const expenses = [
  { name: 'Food', amount: 8000, color: '#F59E0B' },
  { name: 'Transport', amount: 3000, color: '#8B5CF6' }
];

const fixedExpenses = [
  { name: 'Rent', amount: 15000, color: '#EF4444' },
  { name: 'Insurance', amount: 2000, color: '#DC2626' }
];

<ExpensePieChart
  expenses={expenses}
  fixedExpenses={fixedExpenses}
  title="My Expenses"
  showIndividualCategories={false}
  onCategoryToggle={(category, isEnabled) => {
    console.log(\`\${category} toggled: \${isEnabled}\`);
  }}
/>

// Or just use it with no props - it creates default data automatically!
<ExpensePieChart />`}
          </pre>

          <h3 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '8px' }}>
            Props:
          </h3>
          <ul style={{ marginLeft: '20px', marginBottom: '16px' }}>
            <li><strong>expenses</strong>: Array of variable expense objects with name, amount, and optional color</li>
            <li><strong>fixedExpenses</strong>: Array of fixed expense objects with name, amount, and optional color</li>
            <li><strong>title</strong>: Chart title (optional)</li>
            <li><strong>showIndividualCategories</strong>: Enable individual category toggles (optional)</li>
            <li><strong>onCategoryToggle</strong>: Callback function when categories are toggled (optional)</li>
            <li><strong>className</strong>: Additional CSS classes (optional)</li>
          </ul>

          <h3 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '8px' }}>
            Features:
          </h3>
          <ul style={{ marginLeft: '20px' }}>
            <li>✅ <strong>Zero Setup Required</strong> - Works immediately with default data</li>
            <li>✅ Toggle Variable/Fixed expense categories</li>
            <li>✅ Individual category toggles (when enabled)</li>
            <li>✅ Smooth animations and hover effects</li>
            <li>✅ Responsive design for mobile devices</li>
            <li>✅ Customizable colors and styling</li>
            <li>✅ Currency formatting (Indian Rupees)</li>
            <li>✅ Real-time chart updates</li>
            <li>✅ Extensible for future enhancements</li>
            <li>✅ <strong>Automatic fallback to realistic sample data</strong></li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default ExpensePieChartDemo;