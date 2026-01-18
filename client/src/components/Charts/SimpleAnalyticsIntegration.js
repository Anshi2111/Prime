import React from 'react';
import DefaultExpensePieChart from './DefaultExpensePieChart';
import ExpensePieChart from './ExpensePieChart';
import DefaultFinancialChart from './DefaultFinancialChart';
import FinancialBreakdownChart from './FinancialBreakdownChart';

const SimpleAnalyticsIntegration = () => {
  return (
    <div style={{ padding: '20px', maxWidth: '1200px', margin: '0 auto' }}>
      <h1 style={{ 
        fontSize: '28px', 
        fontWeight: 'bold', 
        color: '#111827', 
        marginBottom: '8px' 
      }}>
        Simple Analytics Integration
      </h1>
      <p style={{ 
        color: '#6B7280', 
        fontSize: '16px', 
        marginBottom: '30px' 
      }}>
        Just drop the component anywhere - no setup required!
      </p>

      <div style={{ 
        display: 'grid', 
        gap: '30px',
        gridTemplateColumns: '1fr'
      }}>
        {/* New Design - Matches Screenshot */}
        <div>
          <h2 style={{ 
            fontSize: '20px', 
            fontWeight: 'bold', 
            color: '#111827', 
            marginBottom: '15px' 
          }}>
            🎯 New Design (Matches Your Screenshot)
          </h2>
          <DefaultFinancialChart monthlyIncome={50000} />
        </div>

        {/* Original Designs */}
        <div style={{ 
          display: 'grid', 
          gap: '30px',
          gridTemplateColumns: 'repeat(auto-fit, minmax(500px, 1fr))'
        }}>
          {/* Zero Setup - Just Works */}
          <div>
            <h2 style={{ 
              fontSize: '20px', 
              fontWeight: 'bold', 
              color: '#111827', 
              marginBottom: '15px' 
            }}>
              🚀 Zero Setup Version
            </h2>
            <DefaultExpensePieChart />
          </div>

          {/* Empty Props - Still Works */}
          <div>
            <h2 style={{ 
              fontSize: '20px', 
              fontWeight: 'bold', 
              color: '#111827', 
              marginBottom: '15px' 
            }}>
              ⚡ Even With Empty Props
            </h2>
            <ExpensePieChart 
              expenses={[]}
              fixedExpenses={[]}
              title="Auto-Generated Data"
            />
          </div>
        </div>
      </div>

      {/* Integration Code */}
      <div style={{ 
        marginTop: '40px', 
        padding: '20px', 
        background: '#F9FAFB', 
        borderRadius: '12px',
        border: '1px solid #E5E7EB'
      }}>
        <h3 style={{ 
          fontSize: '18px', 
          fontWeight: 'bold', 
          color: '#111827', 
          marginBottom: '16px' 
        }}>
          🎯 How to Add to Your Analytics Page
        </h3>
        
        <div style={{ color: '#374151', lineHeight: '1.6' }}>
          <p style={{ marginBottom: '16px' }}>
            <strong>Option 1: New Design (Matches Your Screenshot)</strong>
          </p>
          <pre style={{ 
            background: '#1F2937', 
            color: '#F9FAFB', 
            padding: '16px', 
            borderRadius: '8px',
            overflow: 'auto',
            fontSize: '14px',
            marginBottom: '20px'
          }}>
{`// In your Analytics.js component
import DefaultFinancialChart from '../Charts/DefaultFinancialChart';

// Replace any existing pie chart with:
<DefaultFinancialChart monthlyIncome={50000} />

// Or with dynamic income:
<DefaultFinancialChart monthlyIncome={user.monthlySalary} />

// Or use the full component with your data:
import FinancialBreakdownChart from '../Charts/FinancialBreakdownChart';

<FinancialBreakdownChart
  expenses={variableExpenses}
  fixedExpenses={fixedExpenses}
  monthlyIncome={user.monthlySalary}
/>`}
          </pre>

          <p style={{ marginBottom: '16px' }}>
            <strong>Option 2: Zero Setup (Original Design)</strong>
          </p>
          <pre style={{ 
            background: '#1F2937', 
            color: '#F9FAFB', 
            padding: '16px', 
            borderRadius: '8px',
            overflow: 'auto',
            fontSize: '14px',
            marginBottom: '20px'
          }}>
{`// In your Analytics.js component
import DefaultExpensePieChart from '../Charts/DefaultExpensePieChart';

// Replace any existing pie chart with:
<DefaultExpensePieChart 
  title="Fixed vs Variable Expenses" 
/>

// Or with detailed view:
<DefaultExpensePieChart 
  title="Expense Categories"
  showIndividualCategories={true}
/>`}
          </pre>

          <p style={{ marginBottom: '16px' }}>
            <strong>Option 3: With Your Data (Falls back to defaults if empty)</strong>
          </p>
          <pre style={{ 
            background: '#1F2937', 
            color: '#F9FAFB', 
            padding: '16px', 
            borderRadius: '8px',
            overflow: 'auto',
            fontSize: '14px'
          }}>
{`// In your Analytics.js component
import ExpensePieChart from '../Charts/ExpensePieChart';

// Use with your data (or empty arrays - it will create defaults)
<ExpensePieChart
  expenses={variableExpenses || []}
  fixedExpenses={fixedExpenses || []}
  title="My Expenses"
  onCategoryToggle={(category, isEnabled) => {
    console.log(\`\${category} toggled: \${isEnabled}\`);
  }}
/>`}
          </pre>

          <div style={{ 
            marginTop: '20px', 
            padding: '16px', 
            background: '#EFF6FF', 
            borderRadius: '8px',
            border: '1px solid #BFDBFE'
          }}>
            <p style={{ 
              margin: 0, 
              color: '#1E40AF', 
              fontSize: '14px',
              fontWeight: '500'
            }}>
              💡 <strong>Pro Tip:</strong> The new FinancialBreakdownChart matches your exact design with pie chart on the left and summary cards on the right. It automatically creates realistic sample data when no data is provided!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SimpleAnalyticsIntegration;