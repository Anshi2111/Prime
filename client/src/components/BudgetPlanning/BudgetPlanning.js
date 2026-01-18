import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { 
  FiPlus, 
  FiRefreshCw, 
  FiEdit2, 
  FiTrash2,
  FiDollarSign,
  FiPercent,
  FiTarget,
  FiLock
} from 'react-icons/fi';
import { useAuth } from '../../contexts/AuthContext';
import LoadingSpinner from '../UI/LoadingSpinner';
import IncomeRequired from '../UI/IncomeRequired';
import CategoryEditor from './CategoryEditor';
import BudgetWizard from '../BudgetWizard/BudgetWizard';
import './BudgetPlanning.css';

const BudgetPlanning = () => {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [categories, setCategories] = useState([]);
  const [fixedExpenses, setFixedExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCategoryEditor, setShowCategoryEditor] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [actionLoading, setActionLoading] = useState('');
  const [showBudgetWizard, setShowBudgetWizard] = useState(false);

  useEffect(() => {
    if (user?.monthlySalary > 0) {
      fetchBudgetData();
    } else {
      setLoading(false);
    }
  }, [user]);

  // Check if user has set monthly income
  if (!loading && (!user?.monthlySalary || user.monthlySalary <= 0)) {
    return <IncomeRequired />;
  }

  const fetchBudgetData = async () => {
    try {
      const [summaryRes, categoriesRes, fixedExpensesRes] = await Promise.all([
        axios.get('/api/budget/summary'),
        axios.get('/api/categories'),
        axios.get('/api/fixed-expenses')
      ]);

      setSummary(summaryRes.data);
      setCategories(categoriesRes.data.categories);
      setFixedExpenses(fixedExpensesRes.data.expenses);
    } catch (error) {
      console.error('Failed to fetch budget data:', error);
      toast.error('Failed to load budget data');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateDefaultPlan = async () => {
    if (!user?.monthlySalary) {
      toast.error('Please set your monthly salary first');
      return;
    }

    setActionLoading('default');
    try {
      await axios.post('/api/budget/create-default');
      toast.success('Default budget plan created successfully!');
      await fetchBudgetData();
    } catch (error) {
      const message = error.response?.data?.error || 'Failed to create default plan';
      toast.error(message);
    } finally {
      setActionLoading('');
    }
  };

  const handleRecalculate = async () => {
    setActionLoading('recalculate');
    try {
      await axios.post('/api/budget/recalculate');
      toast.success('Budget recalculated successfully!');
      await fetchBudgetData();
    } catch (error) {
      const message = error.response?.data?.error || 'Failed to recalculate budget';
      toast.error(message);
    } finally {
      setActionLoading('');
    }
  };

  const handleRefresh = async () => {
    setActionLoading('refresh');
    await fetchBudgetData();
    setActionLoading('');
    toast.success('Budget data refreshed');
  };

  const handleEditCategory = (category) => {
    setEditingCategory(category);
    setShowCategoryEditor(true);
  };

  const handleDeleteCategory = async (categoryId) => {
    if (!window.confirm('Are you sure you want to delete this category?')) {
      return;
    }

    try {
      await axios.delete(`/api/categories/${categoryId}`);
      toast.success('Category deleted successfully');
      await fetchBudgetData();
    } catch (error) {
      const message = error.response?.data?.error || 'Failed to delete category';
      toast.error(message);
    }
  };

  const handleCategorySuccess = () => {
    setShowCategoryEditor(false);
    setEditingCategory(null);
    fetchBudgetData();
  };

  const handleWizardComplete = () => {
    setShowBudgetWizard(false);
    fetchBudgetData();
    toast.success('Budget wizard completed successfully!');
  };

  const handleWizardCancel = () => {
    setShowBudgetWizard(false);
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

  // Show Budget Wizard if requested
  if (showBudgetWizard) {
    return (
      <BudgetWizard 
        onComplete={handleWizardComplete}
        onCancel={handleWizardCancel}
      />
    );
  }

  const hasCategories = categories.length > 0;
  const hasFixedExpenses = fixedExpenses.length > 0;
  const isOverAllocated = summary?.totalPercentage > 100 || summary?.availableBalance < 0;

  // Calculate totals
  const totalFixedExpenses = fixedExpenses.reduce((sum, exp) => sum + parseFloat(exp.amount || 0), 0);
  const remainingAfterFixed = (user?.monthlySalary || 0) - totalFixedExpenses;

  return (
    <div className="budget-planning">
      <div className="budget-header">
        <div>
          <h1 className="budget-title">Budget Planning</h1>
          <p className="budget-subtitle">
            Manage your fixed and variable expenses with monthly income of {formatCurrency(user?.monthlySalary || 0)}
          </p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="summary-cards">
        <div className="summary-card">
          <div className="summary-icon">
            <FiDollarSign />
          </div>
          <div className="summary-content">
            <div className="summary-value">{formatCurrency(user?.monthlySalary || 0)}</div>
            <div className="summary-label">Monthly Income</div>
          </div>
        </div>

        <div className="summary-card">
          <div className="summary-icon">
            <FiLock />
          </div>
          <div className="summary-content">
            <div className="summary-value">{formatCurrency(totalFixedExpenses)}</div>
            <div className="summary-label">Fixed Expenses</div>
          </div>
        </div>

        <div className="summary-card">
          <div className="summary-icon">
            <FiTarget />
          </div>
          <div className="summary-content">
            <div className="summary-value">{summary?.totalCategories || 0}</div>
            <div className="summary-label">Variable Categories</div>
          </div>
        </div>

        <div className="summary-card">
          <div className="summary-icon">
            <FiPercent />
          </div>
          <div className="summary-content">
            <div className={`summary-value ${remainingAfterFixed < 0 ? 'negative' : ''}`}>
              {formatCurrency(remainingAfterFixed)}
            </div>
            <div className="summary-label">Available for Variables</div>
          </div>
        </div>
      </div>

      {/* Warnings */}
      {remainingAfterFixed < 0 && (
        <div className="alert alert-warning">
          <span>
            ⚠️ Warning: Your fixed expenses exceed your monthly income. 
            Please reduce fixed expenses or increase your salary.
          </span>
        </div>
      )}

      {isOverAllocated && (
        <div className="alert alert-warning">
          <span>
            ⚠️ Warning: Your variable category allocations exceed available balance. 
            Please adjust your categories.
          </span>
        </div>
      )}

      {/* Actions */}
      <div className="budget-actions">
        <button
          className="btn btn-primary"
          onClick={() => setShowBudgetWizard(true)}
        >
          <FiTarget size={16} />
          Start Budget Wizard
        </button>

        <button
          className="btn btn-secondary"
          onClick={handleCreateDefaultPlan}
          disabled={actionLoading === 'default'}
        >
          {actionLoading === 'default' ? 'Creating...' : 'Create Default Plan'}
        </button>

        <button
          className="btn btn-secondary"
          onClick={handleRecalculate}
          disabled={actionLoading === 'recalculate' || !hasCategories}
        >
          <FiRefreshCw size={16} />
          {actionLoading === 'recalculate' ? 'Recalculating...' : 'Recalculate'}
        </button>

        <button
          className="btn btn-secondary"
          onClick={handleRefresh}
          disabled={actionLoading === 'refresh'}
        >
          <FiRefreshCw size={16} />
          {actionLoading === 'refresh' ? 'Refreshing...' : 'Refresh'}
        </button>

        <button
          className="btn btn-success"
          onClick={() => setShowCategoryEditor(true)}
        >
          <FiPlus size={16} />
          Add Variable Category
        </button>
      </div>

      {/* Fixed Expenses Section */}
      {hasFixedExpenses && (
        <div className="categories-section">
          <h2 className="section-title">
            <FiLock size={20} />
            Fixed Expenses (Committed)
          </h2>
          <div className="categories-list">
            {fixedExpenses.map(expense => (
              <div key={expense.id} className="category-item fixed-expense">
                <div className="category-main">
                  <div className="category-info">
                    <div className="category-color fixed-expense-color" />
                    <div className="category-details">
                      <h3 className="category-name">{expense.category_name}</h3>
                      <div className="category-allocation">
                        <span className="allocation-badge fixed">
                          Fixed Monthly
                        </span>
                      </div>
                      {expense.description && (
                        <div className="category-description">{expense.description}</div>
                      )}
                    </div>
                  </div>

                  <div className="category-balance">
                    <div className="balance-amount">
                      {formatCurrency(expense.amount)}
                    </div>
                    <div className="balance-label">Monthly</div>
                  </div>

                  <div className="category-status">
                    <span className="status-badge committed">Committed</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Variable Categories Section */}
      {hasCategories ? (
        <div className="categories-section">
          <h2 className="section-title">
            <FiTarget size={20} />
            Variable Expense Categories
          </h2>
          <div className="categories-list">
            {categories.map(category => (
              <div key={category.id} className="category-item">
                <div className="category-main">
                  <div className="category-info">
                    <div 
                      className="category-color"
                      style={{ backgroundColor: category.color }}
                    />
                    <div className="category-details">
                      <h3 className="category-name">{category.name}</h3>
                      <div className="category-allocation">
                        {category.allocation_type === 'percentage' ? (
                          <span className="allocation-badge percentage">
                            {category.allocation_percentage}%
                          </span>
                        ) : (
                          <span className="allocation-badge fixed">
                            {formatCurrency(category.fixed_amount)}
                          </span>
                        )}
                        {category.is_default && (
                          <span className="default-badge">Default</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="category-balance">
                    <div className="balance-amount">
                      {formatCurrency(category.current_balance)}
                    </div>
                    <div className="balance-label">Available</div>
                  </div>

                  <div className="category-actions">
                    <button
                      className="btn-icon"
                      onClick={() => handleEditCategory(category)}
                      aria-label="Edit category"
                    >
                      <FiEdit2 size={16} />
                    </button>
                    <button
                      className="btn-icon btn-icon-danger"
                      onClick={() => handleDeleteCategory(category.id)}
                      aria-label="Delete category"
                    >
                      <FiTrash2 size={16} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="empty-state">
          <div className="empty-icon">
            <FiTarget size={64} />
          </div>
          <h3 className="empty-title">No variable categories yet</h3>
          <p className="empty-description">
            Create variable expense categories from your remaining budget after fixed expenses
          </p>
          <div className="empty-actions">
            <button
              className="btn btn-primary btn-lg"
              onClick={() => setShowBudgetWizard(true)}
            >
              <FiTarget size={20} />
              Start Budget Wizard
            </button>
            <button
              className="btn btn-secondary btn-lg"
              onClick={handleCreateDefaultPlan}
              disabled={!user?.monthlySalary}
            >
              Create Default Budget Plan
            </button>
            <button
              className="btn btn-secondary btn-lg"
              onClick={() => setShowCategoryEditor(true)}
            >
              Create Custom Category
            </button>
          </div>
          {!user?.monthlySalary && (
            <p className="empty-note">
              💡 Set your monthly salary in settings to use percentage-based categories
            </p>
          )}
        </div>
      )}

      {/* Category Editor Modal */}
      {showCategoryEditor && (
        <CategoryEditor
          category={editingCategory}
          onSuccess={handleCategorySuccess}
          onCancel={() => {
            setShowCategoryEditor(false);
            setEditingCategory(null);
          }}
          monthlySalary={remainingAfterFixed} // Pass remaining budget after fixed expenses
        />
      )}
    </div>
  );
};

export default BudgetPlanning;