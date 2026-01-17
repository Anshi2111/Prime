import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { FiPlus, FiEdit2, FiTrash2 } from 'react-icons/fi';
import LoadingSpinner from '../UI/LoadingSpinner';
import './Categories.css';

const Categories = () => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    allocationPercentage: '',
    color: '#3B82F6'
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    try {
      const response = await axios.get('/api/categories');
      setCategories(response.data.categories);
    } catch (error) {
      console.error('Failed to fetch categories:', error);
      toast.error('Failed to load categories');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Category name is required';
    }

    if (!formData.allocationPercentage) {
      newErrors.allocationPercentage = 'Allocation percentage is required';
    } else if (isNaN(formData.allocationPercentage) || parseFloat(formData.allocationPercentage) <= 0) {
      newErrors.allocationPercentage = 'Please enter a valid percentage';
    } else if (parseFloat(formData.allocationPercentage) > 100) {
      newErrors.allocationPercentage = 'Percentage cannot exceed 100%';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) return;

    try {
      if (editingCategory) {
        await axios.put(`/api/categories/${editingCategory.id}`, formData);
        toast.success('Category updated successfully');
      } else {
        await axios.post('/api/categories', formData);
        toast.success('Category created successfully');
      }
      
      fetchCategories();
      resetForm();
    } catch (error) {
      const message = error.response?.data?.error || 'Operation failed';
      toast.error(message);
    }
  };

  const handleEdit = (category) => {
    setEditingCategory(category);
    setFormData({
      name: category.name,
      allocationPercentage: category.allocation_percentage.toString(),
      color: category.color
    });
    setShowForm(true);
  };

  const handleDelete = async (categoryId) => {
    if (!window.confirm('Are you sure you want to delete this category?')) {
      return;
    }

    try {
      await axios.delete(`/api/categories/${categoryId}`);
      toast.success('Category deleted successfully');
      fetchCategories();
    } catch (error) {
      const message = error.response?.data?.error || 'Failed to delete category';
      toast.error(message);
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      allocationPercentage: '',
      color: '#3B82F6'
    });
    setEditingCategory(null);
    setShowForm(false);
    setErrors({});
  };

  const totalAllocation = categories.reduce((sum, cat) => sum + cat.allocation_percentage, 0);

  if (loading) {
    return <LoadingSpinner />;
  }

  return (
    <div className="categories-page">
      <div className="categories-header">
        <div>
          <h1 className="categories-title">Categories</h1>
          <p className="categories-subtitle">
            Manage your spending categories and budget allocation
          </p>
        </div>
        <button 
          className="btn btn-primary"
          onClick={() => setShowForm(true)}
        >
          <FiPlus size={16} />
          Add Category
        </button>
      </div>

      {/* Allocation Summary */}
      <div className="allocation-summary">
        <div className="summary-card">
          <div className="summary-label">Total Allocation</div>
          <div className={`summary-value ${totalAllocation > 100 ? 'over-allocated' : ''}`}>
            {totalAllocation.toFixed(1)}%
          </div>
        </div>
        <div className="summary-card">
          <div className="summary-label">Remaining</div>
          <div className="summary-value">
            {Math.max(0, 100 - totalAllocation).toFixed(1)}%
          </div>
        </div>
      </div>

      {totalAllocation > 100 && (
        <div className="alert alert-warning">
          <span>Warning: Total allocation exceeds 100%. Please adjust your categories.</span>
        </div>
      )}

      {/* Category Form */}
      {showForm && (
        <div className="category-form-overlay">
          <div className="category-form-modal">
            <div className="form-header">
              <h3>{editingCategory ? 'Edit Category' : 'Add New Category'}</h3>
              <button 
                className="form-close"
                onClick={resetForm}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit} className="category-form">
              <div className="form-group">
                <label htmlFor="name" className="form-label">
                  Category Name
                </label>
                <input
                  type="text"
                  id="name"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  className={`form-input ${errors.name ? 'form-input-error' : ''}`}
                  placeholder="e.g., Food, Transport, Entertainment"
                />
                {errors.name && (
                  <div className="form-error">{errors.name}</div>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="allocationPercentage" className="form-label">
                  Allocation Percentage
                </label>
                <input
                  type="number"
                  id="allocationPercentage"
                  name="allocationPercentage"
                  value={formData.allocationPercentage}
                  onChange={handleInputChange}
                  className={`form-input ${errors.allocationPercentage ? 'form-input-error' : ''}`}
                  placeholder="e.g., 25"
                  min="0"
                  max="100"
                  step="0.1"
                />
                {errors.allocationPercentage && (
                  <div className="form-error">{errors.allocationPercentage}</div>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="color" className="form-label">
                  Color
                </label>
                <div className="color-input-container">
                  <input
                    type="color"
                    id="color"
                    name="color"
                    value={formData.color}
                    onChange={handleInputChange}
                    className="color-input"
                  />
                  <input
                    type="text"
                    value={formData.color}
                    onChange={handleInputChange}
                    name="color"
                    className="form-input color-text-input"
                    placeholder="#3B82F6"
                  />
                </div>
              </div>

              <div className="form-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={resetForm}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                >
                  {editingCategory ? 'Update' : 'Create'} Category
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Categories List */}
      <div className="categories-list">
        {categories.length === 0 ? (
          <div className="empty-state">
            <p>No categories found. Create your first category to get started.</p>
          </div>
        ) : (
          categories.map(category => (
            <div key={category.id} className="category-item">
              <div className="category-item-header">
                <div className="category-item-info">
                  <div 
                    className="category-item-color"
                    style={{ backgroundColor: category.color }}
                  />
                  <div>
                    <h3 className="category-item-name">{category.name}</h3>
                    <div className="category-item-details">
                      {category.allocation_percentage}% • ₹{category.current_balance.toFixed(2)} available
                    </div>
                  </div>
                </div>
                <div className="category-item-actions">
                  <button
                    className="btn-icon"
                    onClick={() => handleEdit(category)}
                    aria-label="Edit category"
                  >
                    <FiEdit2 size={16} />
                  </button>
                  <button
                    className="btn-icon btn-icon-danger"
                    onClick={() => handleDelete(category.id)}
                    aria-label="Delete category"
                  >
                    <FiTrash2 size={16} />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default Categories;