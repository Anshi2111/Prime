import React, { useState, useEffect } from 'react';
import axios from 'axios';
import ExpensePieChart from './ExpensePieChart';
import { toast } from 'react-toastify';

const AnalyticsIntegrationExample = () => {
  const [expenses, setExpenses] = useState([]);
  const [fixedExpenses, setFixedExpenses] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchExpenseData();
  }, []);

  const fetchExpenseData = async () => {
    try {
      setLoading(true);
      
      // Fetch variable categories
      const categoriesResponse = await axios.get('/api/categories');
      const categories = categoriesResponse.data.categories || [];
      
      // Fetch fixed expenses
      const fixedResponse = await axios.get('/api/fixed-expenses');
      const fixed = fixedResponse.data.expenses || [];
      
      // Transform data for the pie chart
      const transformedExpenses = categories.map(category => ({
        name: category.name,
        amount: category.current_balance || 0,
        color: category.color || '#F59E0B',
        hoverColor: adjustColor(category.color || '#F59E0B', -20)
      }));
      
      const transformedFixed = fixed.map(expense => ({
        name: expense.category_name,
        amount: expense.amount || 0,
        color: '#EF4444',
        hoverColor: '#DC2626'
      }));
      
      setExpenses(transformedExpenses);
      setFixedExpenses(transformedFixed);
      
    } catch (error) {
      console.error('Failed to fetch expense data:', error);
      toast.error('Failed to load expense data');
    } finally {
      setLoading(false);
    }
  };

  // Helper function to adjust color brightness
  const adjustColor = (color, amount) => {
    const usePound = color[0] === '#';
    const col = usePound ? color.slice(1) : color;
    const num = parseInt(col, 16);
    let r = (num >> 16) + amount;
    let g = (num >> 8 & 0x00FF) + amount;
    let b = (num & 0x0000FF) + amount;
    r = r > 255 ? 255 : r < 0 ? 0 : r;
    g = g > 255 ? 255 : g < 0 ? 0 : g;
    b = b > 255 ? 255 : b < 0 ? 0 : b;
    return (usePound ? '#' : '') + (r << 16 | g << 8 | b).toString(16).padStart(6, '0');
  };

  const handleCategoryToggle = (category, isEnabled) => {
    console.log(`Category ${category} toggled:`, isEnabled);
    // You can add analytics tracking here
  };

  if (loading) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '400px',
        color: '#6B7280'
      }}>
        Loading expense data...
      </div>
    );
  }

  return (
    <div style={{ padding: '20px' }}>
      <h2 style={{ 
        fontSize: '24px', 
        fontWeight: 'bold', 
        color: '#111827', 
        marginBottom: '20px' 
      }}>
        Analytics Integration Example
      </h2>
      
      <div style={{ 
        display: 'grid', 
        gap: '30px',
        gridTemplateColumns: 'repeat(auto-fit, minmax(500px, 1fr))'
      }}>
        {/* Basic Aggregated View */}
        <ExpensePieChart
          expenses={expenses}
          fixedExpenses={fixedExpenses}
          title="Monthly Expense Overview"
          onCategoryToggle={handleCategoryToggle}
        />
        
        {/* Detailed Individual Categories View */}
        <ExpensePieChart
          expenses={expenses}
          fixedExpenses={fixedExpenses}
          title="Detailed Category Breakdown"
          showIndividualCategories={true}
          onCategoryToggle={handleCategoryToggle}
        />
      </div>
      
      {/* Usage in existing Analytics component */}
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
          Integration with Analytics Component
        </h3>
        
        <p style={{ color: '#374151', marginBottom: '16px' }}>
          To integrate this component into your existing Analytics page, replace the current pie chart implementation with:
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

// Replace the existing pie chart section with:
<ExpensePieChart
  expenses={variableExpenses}
  fixedExpenses={fixedExpenses}
  title="Fixed vs Variable Expenses Breakdown"
  showIndividualCategories={showDetailedView}
  onCategoryToggle={(category, isEnabled) => {
    // Handle category toggle
    console.log(\`\${category} toggled: \${isEnabled}\`);
  }}
/>`}
        </pre>
      </div>
    </div>
  );
};

export default AnalyticsIntegrationExample;