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
  FiTarget
} from 'react-icons/fi';
import { useAuth } from '../../contexts/AuthContext';
import LoadingSpinner from '../UI/LoadingSpinner';
import IncomeRequired from '../UI/IncomeRequired';
import CategoryEditor from './CategoryEditor';
import './BudgetPlanning.css';

const BudgetPlanning = () => {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCategoryEditor, setShowCategoryEditor] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [actionLoading, setActionLoading] = useState('');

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
      const [summaryRes, categoriesRes] = await Promise.all([
        axios.get('/api/budget/summary'),
        axios.get('/api/categories')
      ]);

      setSummary(summaryRes.data);
      setCategories(categoriesRes.data.categories);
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

  const hasCategories = categories.length > 0;
  const isOverAllocated = summary?.totalPercentage > 100 || summary?.availableBalance < 0;

  return (
    <div className="budget-planning">
      <div className="budget-header">
        <div>
          <h1 className="budget-title">Budget Planning</h1>
          <p className="budget-subtitle">
            Manage your spending categories and allocations
          </p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="summary-cards">
        <div className="summary-card">
          <div className="summary-icon">
            <FiTarget />
          </div>
          <div className="summary-content">
            <div className="summary-value">{summary?.totalCategories || 0}</div>
            <div className="summary-label">Total Categories</div>
          </div>
        </div>

        <div className="summary-card">
          <div className="summary-icon">
            <FiPercent />
          </div>
          <div className="summary-content">
            <div className={`summary-value ${summary?.totalPercentage > 100 ? 'over-allocated' : ''}`}>
              {summary?.totalPercentage?.toFixed(1) || 0}%
            </div>
            <div className="summary-label">Percentage Allocated</div>
          </div>
        </div>

        <div className="summary-card">
          <div className="summary-icon">
            <FiDollarSign />
          </div>
          <div className="summary-content">
            <div className="summary-value">
              {formatCurrency(summary?.totalAllocated || 0)}
            </div>
            <div className="summary-label">Total Allocated</div>
          </div>
        </div>

        <div className="summary-card">
          <div className="summary-icon">
            <FiTarget />
          </div>
          <div className="summary-content">
            <div className={`summary-value ${summary?.availableBalance < 0 ? 'negative' : ''}`}>
              {formatCurrency(summary?.availableBalance || 0)}
            </div>
            <div className="summary-label">Available Balance</div>
          </div>
        </div>
      </div>

      {/* Warnings */}
      {isOverAllocated && (
        <div className="alert alert-warning">
          <span>
            ⚠️ Warning: Your allocations exceed your monthly salary. 
            Please adjust your categories or increase your salary.
          </span>
        </div>
      )}

      {/* Actions */}
      <div className="budget-actions">
        <button
          className="btn btn-primary"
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
          Add Category
        </button>
      </div>

      {/* Categories List */}
      {hasCategories ? (
        <div className="categories-section">
          <h2 className="section-title">Budget Categories</h2>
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
          <h3 className="empty-title">No budget categories yet</h3>
          <p className="empty-description">
            Create your first budget category to start managing your finances
          </p>
          <div className="empty-actions">
            <button
              className="btn btn-primary btn-lg"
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
          monthlySalary={user?.monthlySalary || 0}
        />
      )}
    </div>
  );
};

export default BudgetPlanning;