import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { 
  FiDollarSign, 
  FiLock, 
  FiPlus, 
  FiTrash2, 
  FiArrowRight, 
  FiArrowLeft,
  FiCheck,
  FiAlertCircle,
  FiTarget
} from 'react-icons/fi';
import { useAuth } from '../../contexts/AuthContext';
import LoadingSpinner from '../UI/LoadingSpinner';
import './BudgetWizard.css';

const BudgetWizard = ({ onComplete, onCancel }) => {
  const { user } = useAuth();
  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [fixedExpenses, setFixedExpenses] = useState([]);
  const [variableCategories, setVariableCategories] = useState([]);
  const [budgetSummary, setBudgetSummary] = useState(null);

  // Step 1: Fixed Expenses Form
  const [newExpense, setNewExpense] = useState({
    categoryName: '',
    amount: '',
    description: ''
  });

  // Step 2: Variable Categories Form
  const [newCategory, setNewCategory] = useState({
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

  useEffect(() => {
    if (currentStep === 1) {
      // Load existing fixed expenses if any
      fetchFixedExpenses();
    }
  }, [currentStep]);

  const fetchFixedExpenses = async () => {
    try {
      const response = await axios.get('/api/fixed-expenses');
      if (response.data.expenses.length > 0) {
        setFixedExpenses(response.data.expenses.map(exp => ({
          id: exp.id,
          categoryName: exp.category_name,
          amount: exp.amount,
          description: exp.description
        })));
      }
    } catch (error) {
      console.error('Failed to fetch fixed expenses:', error);
    }
  };

  // Step 1: Fixed Expenses Management
  const handleAddFixedExpense = () => {
    if (!newExpense.categoryName || !newExpense.amount || parseFloat(newExpense.amount) <= 0) {
      toast.error('Please provide valid category name and amount');
      return;
    }

    const expense = {
      id: Date.now(), // Temporary ID for frontend
      categoryName: newExpense.categoryName,
      amount: parseFloat(newExpense.amount),
      description: newExpense.description
    };

    setFixedExpenses([...fixedExpenses, expense]);
    setNewExpense({ categoryName: '', amount: '', description: '' });
  };

  const handleRemoveFixedExpense = (id) => {
    setFixedExpenses(fixedExpenses.filter(exp => exp.id !== id));
  };

  const handleCreateDefaultFixedExpenses = async () => {
    setLoading(true);
    try {
      const response = await axios.post('/api/fixed-expenses/create-defaults');
      setFixedExpenses(response.data.fixedExpenses.map(exp => ({
        id: exp.id,
        categoryName: exp.categoryName,
        amount: exp.amount,
        description: exp.description
      })));
      toast.success('Default fixed expenses created successfully');
    } catch (error) {
      const message = error.response?.data?.error || 'Failed to create default fixed expenses';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Variable Categories Management
  const handleAddVariableCategory = () => {
    if (!newCategory.name) {
      toast.error('Please provide category name');
      return;
    }

    if (newCategory.allocationType === 'percentage') {
      if (!newCategory.allocationPercentage || parseFloat(newCategory.allocationPercentage) <= 0) {
        toast.error('Please provide valid percentage');
        return;
      }
    } else {
      if (!newCategory.fixedAmount || parseFloat(newCategory.fixedAmount) <= 0) {
        toast.error('Please provide valid amount');
        return;
      }
    }

    const category = {
      id: Date.now(),
      name: newCategory.name,
      allocationType: newCategory.allocationType,
      allocationPercentage: newCategory.allocationType === 'percentage' ? parseFloat(newCategory.allocationPercentage) : 0,
      fixedAmount: newCategory.allocationType === 'fixed' ? parseFloat(newCategory.fixedAmount) : 0,
      color: newCategory.color
    };

    setVariableCategories([...variableCategories, category]);
    setNewCategory({
      name: '',
      allocationType: 'percentage',
      allocationPercentage: '',
      fixedAmount: '',
      color: '#3B82F6'
    });
  };

  const handleRemoveVariableCategory = (id) => {
    setVariableCategories(variableCategories.filter(cat => cat.id !== id));
  };

  const handleCreateDefaultVariableCategories = () => {
    const defaultCategories = [
      { name: 'Food', percentage: 30, color: '#F59E0B' },
      { name: 'Transportation', percentage: 20, color: '#8B5CF6' },
      { name: 'Entertainment', percentage: 15, color: '#EF4444' },
      { name: 'Shopping', percentage: 20, color: '#10B981' },
      { name: 'Savings', percentage: 15, color: '#3B82F6' }
    ];

    const categories = defaultCategories.map(cat => ({
      id: Date.now() + Math.random(),
      name: cat.name,
      allocationType: 'percentage',
      allocationPercentage: cat.percentage,
      fixedAmount: 0,
      color: cat.color
    }));

    setVariableCategories(categories);
    toast.success('Default variable categories added');
  };

  // Navigation
  const handleNext = () => {
    if (currentStep === 1) {
      if (fixedExpenses.length === 0) {
        toast.error('Please add at least one fixed expense or skip this step');
        return;
      }
      // FIXED: Allow zero remaining budget (remainingBudget >= 0 is valid)
      if (remainingBudget < 0) {
        toast.error('Fixed expenses exceed monthly income. Please adjust amounts.');
        return;
      }
    }

    if (currentStep === 2) {
      // FIXED: Only block if negative (availableBudget < 0 is invalid)
      if (availableBudget < 0) {
        toast.error('Variable categories exceed remaining budget. Please adjust allocations.');
        return;
      }
    }

    setCurrentStep(currentStep + 1);
  };

  const handlePrevious = () => {
    setCurrentStep(currentStep - 1);
  };

  const handleSkipFixedExpenses = () => {
    setCurrentStep(2);
  };

  // Final submission
  const handleComplete = async () => {
    setLoading(true);
    try {
      // Save fixed expenses
      for (const expense of fixedExpenses) {
        if (!expense.id || expense.id.toString().length < 10) { // New expense (temporary ID)
          await axios.post('/api/fixed-expenses', {
            categoryName: expense.categoryName,
            amount: expense.amount,
            description: expense.description
          });
        }
      }

      // Save variable categories
      for (const category of variableCategories) {
        await axios.post('/api/categories', {
          name: category.name,
          allocation_type: category.allocationType,
          allocation_percentage: category.allocationPercentage,
          fixed_amount: category.fixedAmount,
          color: category.color
        });
      }

      toast.success('Budget plan created successfully!');
      onComplete();
    } catch (error) {
      const message = error.response?.data?.error || 'Failed to save budget plan';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  if (loading && currentStep !== 1 && currentStep !== 2) {
    return <LoadingSpinner message="Creating your budget plan..." />;
  }

  return (
    <div className="budget-wizard">
      <div className="wizard-header">
        <h1 className="wizard-title">Budget Planning Wizard</h1>
        <div className="wizard-steps">
          <div className={`step ${currentStep >= 1 ? 'active' : ''} ${currentStep > 1 ? 'completed' : ''}`}>
            <span className="step-number">1</span>
            <span className="step-label">Fixed Expenses</span>
          </div>
          <div className={`step ${currentStep >= 2 ? 'active' : ''} ${currentStep > 2 ? 'completed' : ''}`}>
            <span className="step-number">2</span>
            <span className="step-label">Variable Categories</span>
          </div>
          <div className={`step ${currentStep >= 3 ? 'active' : ''}`}>
            <span className="step-number">3</span>
            <span className="step-label">Review & Confirm</span>
          </div>
        </div>
      </div>

      {/* Budget Summary Bar */}
      <div className="budget-summary-bar">
        <div className="summary-item">
          <span className="label">Monthly Income</span>
          <span className="value">₹{monthlyIncome.toLocaleString('en-IN')}</span>
        </div>
        <div className="summary-item">
          <span className="label">Fixed Expenses</span>
          <span className="value negative">₹{totalFixedExpenses.toLocaleString('en-IN')}</span>
        </div>
        <div className="summary-item">
          <span className="label">Remaining Budget</span>
          <span className={`value ${remainingBudget < 0 ? 'negative' : 'positive'}`}>
            ₹{remainingBudget.toLocaleString('en-IN')}
          </span>
        </div>
        {currentStep >= 2 && (
          <div className="summary-item">
            <span className="label">Available</span>
            <span className={`value ${availableBudget < 0 ? 'negative' : 'positive'}`}>
              ₹{availableBudget.toLocaleString('en-IN')}
            </span>
          </div>
        )}
      </div>

      <div className="wizard-content">
        {/* Step 1: Fixed Monthly Expenses */}
        {currentStep === 1 && (
          <div className="wizard-step">
            <div className="step-header">
              <FiLock size={24} />
              <div>
                <h2>Step 1: Fixed Monthly Expenses</h2>
                <p>Define your non-negotiable monthly expenses that repeat every month</p>
              </div>
            </div>

            <div className="step-actions">
              <button 
                className="btn btn-secondary"
                onClick={handleCreateDefaultFixedExpenses}
                disabled={loading}
              >
                {loading ? 'Creating...' : 'Add Default Fixed Expenses'}
              </button>
              <button 
                className="btn btn-outline"
                onClick={handleSkipFixedExpenses}
              >
                Skip Fixed Expenses
              </button>
            </div>

            {/* Add Fixed Expense Form */}
            <div className="expense-form">
              <h3>Add Fixed Expense</h3>
              <div className="form-row">
                <input
                  type="text"
                  placeholder="Category name (e.g., Rent, EMI)"
                  value={newExpense.categoryName}
                  onChange={(e) => setNewExpense({...newExpense, categoryName: e.target.value})}
                />
                <input
                  type="number"
                  placeholder="Amount"
                  value={newExpense.amount}
                  onChange={(e) => setNewExpense({...newExpense, amount: e.target.value})}
                />
                <input
                  type="text"
                  placeholder="Description (optional)"
                  value={newExpense.description}
                  onChange={(e) => setNewExpense({...newExpense, description: e.target.value})}
                />
                <button className="btn btn-primary" onClick={handleAddFixedExpense}>
                  <FiPlus size={16} />
                </button>
              </div>
            </div>

            {/* Fixed Expenses List */}
            <div className="expenses-list">
              {fixedExpenses.map(expense => (
                <div key={expense.id} className="expense-item">
                  <div className="expense-info">
                    <h4>{expense.categoryName}</h4>
                    <p>{expense.description}</p>
                  </div>
                  <div className="expense-amount">₹{expense.amount.toLocaleString('en-IN')}</div>
                  <button 
                    className="btn btn-danger btn-sm"
                    onClick={() => handleRemoveFixedExpense(expense.id)}
                  >
                    <FiTrash2 size={14} />
                  </button>
                </div>
              ))}
            </div>

            {remainingBudget < 0 && (
              <div className="alert alert-danger">
                <FiAlertCircle size={16} />
                Warning: Fixed expenses exceed your monthly income by ₹{Math.abs(remainingBudget).toLocaleString('en-IN')}
              </div>
            )}
          </div>
        )}

        {/* Step 2: Variable Categories */}
        {currentStep === 2 && (
          <div className="wizard-step">
            <div className="step-header">
              <FiTarget size={24} />
              <div>
                <h2>Step 2: Variable Categories</h2>
                <p>Allocate your remaining budget (₹{remainingBudget.toLocaleString('en-IN')}) to spending categories</p>
              </div>
            </div>

            <div className="step-actions">
              <button 
                className="btn btn-secondary"
                onClick={handleCreateDefaultVariableCategories}
              >
                Add Default Categories
              </button>
            </div>

            {/* Add Variable Category Form */}
            <div className="category-form">
              <h3>Add Category</h3>
              <div className="form-row">
                <input
                  type="text"
                  placeholder="Category name"
                  value={newCategory.name}
                  onChange={(e) => setNewCategory({...newCategory, name: e.target.value})}
                />
                <select
                  value={newCategory.allocationType}
                  onChange={(e) => setNewCategory({...newCategory, allocationType: e.target.value})}
                >
                  <option value="percentage">Percentage</option>
                  <option value="fixed">Fixed Amount</option>
                </select>
                {newCategory.allocationType === 'percentage' ? (
                  <input
                    type="number"
                    placeholder="Percentage"
                    value={newCategory.allocationPercentage}
                    onChange={(e) => setNewCategory({...newCategory, allocationPercentage: e.target.value})}
                  />
                ) : (
                  <input
                    type="number"
                    placeholder="Amount"
                    value={newCategory.fixedAmount}
                    onChange={(e) => setNewCategory({...newCategory, fixedAmount: e.target.value})}
                  />
                )}
                <input
                  type="color"
                  value={newCategory.color}
                  onChange={(e) => setNewCategory({...newCategory, color: e.target.value})}
                />
                <button className="btn btn-primary" onClick={handleAddVariableCategory}>
                  <FiPlus size={16} />
                </button>
              </div>
            </div>

            {/* Variable Categories List */}
            <div className="categories-list">
              {variableCategories.map(category => {
                const amount = category.allocationType === 'percentage' 
                  ? (remainingBudget * category.allocationPercentage / 100)
                  : category.fixedAmount;
                
                return (
                  <div key={category.id} className="category-item">
                    <div className="category-color" style={{backgroundColor: category.color}}></div>
                    <div className="category-info">
                      <h4>{category.name}</h4>
                      <p>
                        {category.allocationType === 'percentage' 
                          ? `${category.allocationPercentage}% of remaining budget`
                          : 'Fixed amount'
                        }
                      </p>
                    </div>
                    <div className="category-amount">₹{amount.toLocaleString('en-IN')}</div>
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

            {availableBudget < 0 && (
              <div className="alert alert-danger">
                <FiAlertCircle size={16} />
                Warning: Variable categories exceed remaining budget by ₹{Math.abs(availableBudget).toLocaleString('en-IN')}
              </div>
            )}
          </div>
        )}

        {/* Step 3: Review & Confirm */}
        {currentStep === 3 && (
          <div className="wizard-step">
            <div className="step-header">
              <FiCheck size={24} />
              <div>
                <h2>Step 3: Review & Confirm</h2>
                <p>Review your budget plan before finalizing</p>
              </div>
            </div>

            <div className="budget-review">
              <div className="review-section">
                <h3>Fixed Monthly Expenses</h3>
                <div className="review-items">
                  {fixedExpenses.map(expense => (
                    <div key={expense.id} className="review-item">
                      <span>{expense.categoryName}</span>
                      <span>₹{expense.amount.toLocaleString('en-IN')}</span>
                    </div>
                  ))}
                  <div className="review-total">
                    <span>Total Fixed Expenses</span>
                    <span>₹{totalFixedExpenses.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>

              <div className="review-section">
                <h3>Variable Categories</h3>
                <div className="review-items">
                  {variableCategories.map(category => {
                    const amount = category.allocationType === 'percentage' 
                      ? (remainingBudget * category.allocationPercentage / 100)
                      : category.fixedAmount;
                    
                    return (
                      <div key={category.id} className="review-item">
                        <span>{category.name}</span>
                        <span>₹{amount.toLocaleString('en-IN')}</span>
                      </div>
                    );
                  })}
                  <div className="review-total">
                    <span>Total Variable Expenses</span>
                    <span>₹{totalVariableExpenses.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>

              <div className="review-summary">
                <div className="summary-row">
                  <span>Monthly Income</span>
                  <span>₹{monthlyIncome.toLocaleString('en-IN')}</span>
                </div>
                <div className="summary-row">
                  <span>Total Expenses</span>
                  <span>₹{(totalFixedExpenses + totalVariableExpenses).toLocaleString('en-IN')}</span>
                </div>
                <div className="summary-row final">
                  <span>Remaining Balance</span>
                  <span className={availableBudget >= 0 ? 'positive' : 'negative'}>
                    ₹{availableBudget.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Navigation */}
      <div className="wizard-navigation">
        <div className="nav-left">
          {currentStep > 1 && (
            <button className="btn btn-secondary" onClick={handlePrevious}>
              <FiArrowLeft size={16} />
              Previous
            </button>
          )}
          <button className="btn btn-outline" onClick={onCancel}>
            Cancel
          </button>
        </div>
        <div className="nav-right">
          {currentStep < 3 ? (
            <button className="btn btn-primary" onClick={handleNext}>
              Next
              <FiArrowRight size={16} />
            </button>
          ) : (
            <button 
              className="btn btn-success" 
              onClick={handleComplete}
              disabled={loading || availableBudget < 0}
            >
              {loading ? 'Creating...' : 'Complete Budget Setup'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default BudgetWizard;