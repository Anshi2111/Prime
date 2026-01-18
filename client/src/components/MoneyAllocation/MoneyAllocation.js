import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { 
  FiDollarSign, 
  FiLock, 
  FiTarget, 
  FiPlus, 
  FiTrash2, 
  FiSave,
  FiRefreshCw,
  FiAlertCircle,
  FiCheckCircle,
  FiArrowRight
} from 'react-icons/fi';
import { useAuth } from '../../contexts/AuthContext';
import LoadingSpinner from '../UI/LoadingSpinner';
import IncomeRequired from '../UI/IncomeRequired';
import './MoneyAllocation.css';

const MoneyAllocation = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fixedExpenses, setFixedExpenses] = useState([]);
  const [variableCategories, setVariableCategories] = useState([]);
  const [newFixedExpense, setNewFixedExpense] = useState({
    categoryName: '',
    amount: '',
    description: ''
  });
  const [newVariableCategory, setNewVariableCategory] = useState({
    name: '',
    allocationType: 'percentage',
    allocationPercentage: '',
    fixedAmount: '',
    color: '#3B82F6'
  });

  const monthlyIncome = user?.monthlySalary || 0;
  const totalFixedExpenses = fixedExpenses.reduce((sum, exp) => sum + parseFloat(exp.amount || 0), 0);
  const remainingBudget = monthlyIncome - totalFixedExpenses;

  // Calculate variable expenses total
  const totalVariableExpenses = variableCategories.reduce((sum, cat) => {
    if (cat.allocationType === 'percentage') {
      return sum + (remainingBudget * parseFloat(cat.allocationPercentage || 0) / 100);
    } else {
      return sum + parseFloat(cat.fixedAmount || 0);
    }
  }, 0);

  const availableBudget = remainingBudget - totalVariableExpenses;
  const totalAllocated = totalFixedExpenses + totalVariableExpenses;
  const allocationPercentage = monthlyIncome > 0 ? (totalAllocated / monthlyIncome) * 100 : 0;

  useEffect(() => {
    if (user?.monthlySalary > 0) {
      fetchAllocationData();
    } else {
      setLoading(false);
    }
  }, [user]);

  // Check if user has set monthly income
  if (!loading && (!user?.monthlySalary || user.monthlySalary <= 0)) {
    return <IncomeRequired />;
  }

  const fetchAllocationData = async () => {
    try {
      const [fixedRes, categoriesRes] = await Promise.all([
        axios.get('/api/fixed-expenses'),
        axios.get('/api/categories')
      ]);

      setFixedExpenses(fixedRes.data.expenses || []);
      setVariableCategories(categoriesRes.data.categories || []);
    } catch (error) {
      console.error('Failed to fetch allocation data:', error);
      toast.error('Failed to load budget data');
    } finally {
      setLoading(false);
    }
  };

  const handleAddFixedExpense = async () => {
    if (!newFixedExpense.categoryName || !newFixedExpense.amount || parseFloat(newFixedExpense.amount) <= 0) {
      toast.error('Please provide valid category name and amount');
      return;
    }

    try {
      const response = await axios.post('/api/fixed-expenses', {
        categoryName: newFixedExpense.categoryName,
        amount: parseFloat(newFixedExpense.amount),
        description: newFixedExpense.description
      });

      setFixedExpenses([...fixedExpenses, {
        id: response.data.expenseId,
        category_name: newFixedExpense.categoryName,
        amount: parseFloat(newFixedExpense.amount),
        description: newFixedExpense.description
      }]);

      setNewFixedExpense({ categoryName: '', amount: '', description: '' });
      toast.success('Fixed expense added successfully');
    } catch (error) {
      const message = error.response?.data?.error || 'Failed to add fixed expense';
      toast.error(message);
    }
  };

  const handleRemoveFixedExpense = async (id) => {
    if (!window.confirm('Are you sure you want to remove this fixed expense?')) {
      return;
    }

    try {
      await axios.delete(`/api/fixed-expenses/${id}`);
      setFixedExpenses(fixedExpenses.filter(exp => exp.id !== id));
      toast.success('Fixed expense removed successfully');
    } catch (error) {
      const message = error.response?.data?.error || 'Failed to remove fixed expense';
      toast.error(message);
    }
  };

  const handleAddVariableCategory = async () => {
    if (!newVariableCategory.name) {
      toast.error('Please provide category name');
      return;
    }

    if (newVariableCategory.allocationType === 'percentage') {
      if (!newVariableCategory.allocationPercentage || parseFloat(newVariableCategory.allocationPercentage) <= 0) {
        toast.error('Please provide valid percentage');
        return;
      }
    } else {
      if (!newVariableCategory.fixedAmount || parseFloat(newVariableCategory.fixedAmount) <= 0) {
        toast.error('Please provide valid amount');
        return;
      }
    }

    try {
      const response = await axios.post('/api/categories', {
        name: newVariableCategory.name,
        allocation_type: newVariableCategory.allocationType,
        allocation_percentage: newVariableCategory.allocationType === 'percentage' ? parseFloat(newVariableCategory.allocationPercentage) : 0,
        fixed_amount: newVariableCategory.allocationType === 'fixed' ? parseFloat(newVariableCategory.fixedAmount) : 0,
        color: newVariableCategory.color
      });

      const calculatedAmount = newVariableCategory.allocationType === 'percentage' 
        ? (remainingBudget * parseFloat(newVariableCategory.allocationPercentage) / 100)
        : parseFloat(newVariableCategory.fixedAmount);

      setVariableCategories([...variableCategories, {
        id: response.data.categoryId,
        name: newVariableCategory.name,
        allocation_type: newVariableCategory.allocationType,
        allocation_percentage: newVariableCategory.allocationType === 'percentage' ? parseFloat(newVariableCategory.allocationPercentage) : 0,
        fixed_amount: newVariableCategory.allocationType === 'fixed' ? parseFloat(newVariableCategory.fixedAmount) : 0,
        current_balance: calculatedAmount,
        color: newVariableCategory.color
      }]);

      setNewVariableCategory({
        name: '',
        allocationType: 'percentage',
        allocationPercentage: '',
        fixedAmount: '',
        color: '#3B82F6'
      });
      toast.success('Variable category added successfully');
    } catch (error) {
      const message = error.response?.data?.error || 'Failed to add variable category';
      toast.error(message);
    }
  };

  const handleRemoveVariableCategory = async (id) => {
    if (!window.confirm('Are you sure you want to remove this variable category?')) {
      return;
    }

    try {
      await axios.delete(`/api/categories/${id}`);
      setVariableCategories(variableCategories.filter(cat => cat.id !== id));
      toast.success('Variable category removed successfully');
    } catch (error) {
      const message = error.response?.data?.error || 'Failed to remove variable category';
      toast.error(message);
    }
  };

  const handleCreateDefaultAllocation = async () => {
    setSaving(true);
    try {
      // Create default fixed expenses
      const defaultFixed = [
        { categoryName: 'Rent/EMI', amount: Math.round(monthlyIncome * 0.30), description: 'Housing expenses' },
        { categoryName: 'Utilities', amount: Math.round(monthlyIncome * 0.05), description: 'Electricity, water, internet' },
        { categoryName: 'Insurance', amount: Math.round(monthlyIncome * 0.05), description: 'Health, life insurance' }
      ];

      // Create default variable categories
      const defaultVariable = [
        { name: 'Food & Groceries', percentage: 25, color: '#F59E0B' },
        { name: 'Transportation', percentage: 15, color: '#8B5CF6' },
        { name: 'Entertainment', percentage: 10, color: '#EF4444' },
        { name: 'Shopping', percentage: 15, color: '#10B981' },
        { name: 'Savings', percentage: 35, color: '#3B82F6' }
      ];

      // Add fixed expenses
      for (const expense of defaultFixed) {
        await axios.post('/api/fixed-expenses', expense);
      }

      // Add variable categories
      for (const category of defaultVariable) {
        await axios.post('/api/categories', {
          name: category.name,
          allocation_type: 'percentage',
          allocation_percentage: category.percentage,
          fixed_amount: 0,
          color: category.color
        });
      }

      toast.success('Default budget allocation created successfully!');
      await fetchAllocationData();
    } catch (error) {
      const message = error.response?.data?.error || 'Failed to create default allocation';
      toast.error(message);
    } finally {
      setSaving(false);
    }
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
    return <LoadingSpinner message="Loading money allocation..." />;
  }

  const isOverAllocated = availableBudget < 0;
  const isFullyAllocated = Math.abs(availableBudget) < 1; // Within ₹1
  const hasNoAllocation = fixedExpenses.length === 0 && variableCategories.length === 0;

  return (
    <div className="money-allocation">
      <div className="allocation-header">
        <div>
          <h1 className="allocation-title">Money Allocation</h1>
          <p className="allocation-subtitle">
            Distribute your monthly income of {formatCurrency(monthlyIncome)} across fixed and variable expenses
          </p>
        </div>
        
        {hasNoAllocation && (
          <button
            className="btn btn-primary btn-lg"
            onClick={handleCreateDefaultAllocation}
            disabled={saving}
          >
            {saving ? (
              <>
                <FiRefreshCw className="animate-spin" size={16} />
                Creating...
              </>
            ) : (
              <>
                <FiTarget size={16} />
                Create Default Allocation
              </>
            )}
          </button>
        )}
      </div>

      {/* Allocation Summary */}
      <div className="allocation-summary">
        <div className="summary-card">
          <div className="summary-item">
            <span className="summary-label">Monthly Income</span>
            <span className="summary-value total">{formatCurrency(monthlyIncome)}</span>
          </div>
          <div className="summary-item">
            <span className="summary-label">Fixed Expenses</span>
            <span className="summary-value fixed">{formatCurrency(totalFixedExpenses)}</span>
          </div>
          <div className="summary-item">
            <span className="summary-label">Variable Expenses</span>
            <span className="summary-value variable">{formatCurrency(totalVariableExpenses)}</span>
          </div>
          <div className="summary-item">
            <span className="summary-label">Available Budget</span>
            <span className={`summary-value ${isOverAllocated ? 'negative' : 'positive'}`}>
              {formatCurrency(availableBudget)}
            </span>
          </div>
        </div>

        <div className="allocation-progress">
          <div className="progress-bar">
            <div 
              className="progress-fill"
              style={{ 
                width: `${Math.min(allocationPercentage, 100)}%`,
                backgroundColor: isOverAllocated ? '#EF4444' : isFullyAllocated ? '#10B981' : '#3B82F6'
              }}
            />
          </div>
          <div className="progress-label">
            {allocationPercentage.toFixed(1)}% of income allocated
          </div>
        </div>

        {isOverAllocated && (
          <div className="alert alert-danger">
            <FiAlertCircle size={16} />
            Warning: You've over-allocated by {formatCurrency(Math.abs(availableBudget))}. Please reduce your expenses.
          </div>
        )}

        {isFullyAllocated && !isOverAllocated && (
          <div className="alert alert-success">
            <FiCheckCircle size={16} />
            Perfect! You've allocated your entire monthly income.
          </div>
        )}
      </div>

      {/* Fixed Expenses Section */}
      <div className="allocation-section">
        <div className="section-header">
          <h2 className="section-title">
            <FiLock size={20} />
            Fixed Expenses (Committed Monthly)
          </h2>
        </div>

        <div className="add-item-form">
          <div className="form-row">
            <input
              type="text"
              placeholder="Category name (e.g., Rent, EMI)"
              value={newFixedExpense.categoryName}
              onChange={(e) => setNewFixedExpense({...newFixedExpense, categoryName: e.target.value})}
            />
            <input
              type="number"
              placeholder="Amount"
              value={newFixedExpense.amount}
              onChange={(e) => setNewFixedExpense({...newFixedExpense, amount: e.target.value})}
            />
            <input
              type="text"
              placeholder="Description (optional)"
              value={newFixedExpense.description}
              onChange={(e) => setNewFixedExpense({...newFixedExpense, description: e.target.value})}
            />
            <button className="btn btn-primary" onClick={handleAddFixedExpense}>
              <FiPlus size={16} />
            </button>
          </div>
        </div>

        <div className="items-list">
          {fixedExpenses.map(expense => (
            <div key={expense.id} className="allocation-item fixed-item">
              <div className="item-info">
                <h4>{expense.category_name}</h4>
                <p>{expense.description}</p>
              </div>
              <div className="item-amount">{formatCurrency(expense.amount)}</div>
              <button 
                className="btn btn-danger btn-sm"
                onClick={() => handleRemoveFixedExpense(expense.id)}
              >
                <FiTrash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Variable Categories Section */}
      <div className="allocation-section">
        <div className="section-header">
          <h2 className="section-title">
            <FiTarget size={20} />
            Variable Categories (Flexible Spending)
          </h2>
          <p className="section-subtitle">
            Available for allocation: {formatCurrency(remainingBudget)}
          </p>
        </div>

        <div className="add-item-form">
          <div className="form-row">
            <input
              type="text"
              placeholder="Category name"
              value={newVariableCategory.name}
              onChange={(e) => setNewVariableCategory({...newVariableCategory, name: e.target.value})}
            />
            <select
              value={newVariableCategory.allocationType}
              onChange={(e) => setNewVariableCategory({...newVariableCategory, allocationType: e.target.value})}
            >
              <option value="percentage">Percentage</option>
              <option value="fixed">Fixed Amount</option>
            </select>
            {newVariableCategory.allocationType === 'percentage' ? (
              <input
                type="number"
                placeholder="Percentage"
                value={newVariableCategory.allocationPercentage}
                onChange={(e) => setNewVariableCategory({...newVariableCategory, allocationPercentage: e.target.value})}
              />
            ) : (
              <input
                type="number"
                placeholder="Amount"
                value={newVariableCategory.fixedAmount}
                onChange={(e) => setNewVariableCategory({...newVariableCategory, fixedAmount: e.target.value})}
              />
            )}
            <input
              type="color"
              value={newVariableCategory.color}
              onChange={(e) => setNewVariableCategory({...newVariableCategory, color: e.target.value})}
            />
            <button className="btn btn-primary" onClick={handleAddVariableCategory}>
              <FiPlus size={16} />
            </button>
          </div>
        </div>

        <div className="items-list">
          {variableCategories.map(category => {
            const amount = category.allocation_type === 'percentage' 
              ? (remainingBudget * category.allocation_percentage / 100)
              : category.fixed_amount;
            
            return (
              <div key={category.id} className="allocation-item variable-item">
                <div className="item-color" style={{backgroundColor: category.color}}></div>
                <div className="item-info">
                  <h4>{category.name}</h4>
                  <p>
                    {category.allocation_type === 'percentage' 
                      ? `${category.allocation_percentage}% of remaining budget`
                      : 'Fixed amount'
                    }
                  </p>
                </div>
                <div className="item-amount">{formatCurrency(amount)}</div>
                <button 
                  className="btn btn-danger btn-sm"
                  onClick={() => handleRemoveVariableCategory(category.id)}
                >
                  <FiTrash2 size={14} />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Quick Actions */}
      {!hasNoAllocation && (
        <div className="allocation-actions">
          <button
            className="btn btn-secondary"
            onClick={fetchAllocationData}
          >
            <FiRefreshCw size={16} />
            Refresh Data
          </button>
          
          {isFullyAllocated && (
            <div className="success-message">
              <FiCheckCircle size={20} />
              <span>Your budget is fully allocated! You can now start tracking expenses.</span>
              <FiArrowRight size={16} />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default MoneyAllocation;