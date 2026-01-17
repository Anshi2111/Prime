import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { FiX, FiPercent, FiDollarSign } from 'react-icons/fi';
import './CategoryEditor.css';

const CategoryEditor = ({ category, onSuccess, onCancel, monthlySalary }) => {
  const [formData, setFormData] = useState({
    name: '',
    allocationType: 'percentage',
    allocationPercentage: '',
    fixedAmount: '',
    color: '#3B82F6'
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (category) {
      setFormData({
        name: category.name,
        allocationType: category.allocation_type,
        allocationPercentage: category.allocation_percentage?.toString() || '',
        fixedAmount: category.fixed_amount?.toString() || '',
        color: category.color
      });
    }
  }, [category]);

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

    if (formData.allocationType === 'percentage') {
      if (!formData.allocationPercentage) {
        newErrors.allocationPercentage = 'Percentage is required';
      } else if (isNaN(formData.allocationPercentage) || parseFloat(formData.allocationPercentage) <= 0) {
        newErrors.allocationPercentage = 'Please enter a valid percentage';
      } else if (parseFloat(formData.allocationPercentage) > 100) {
        newErrors.allocationPercentage = 'Percentage cannot exceed 100%';
      }
    } else {
      if (!formData.fixedAmount) {
        newErrors.fixedAmount = 'Fixed amount is required';
      } else if (isNaN(formData.fixedAmount) || parseFloat(formData.fixedAmount) <= 0) {
        newErrors.fixedAmount = 'Please enter a valid amount';
      } else if (parseFloat(formData.fixedAmount) > monthlySalary) {
        newErrors.fixedAmount = 'Amount cannot exceed monthly salary';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) return;

    setLoading(true);
    try {
      const payload = {
        name: formData.name.trim(),
        allocationType: formData.allocationType,
        color: formData.color
      };

      if (formData.allocationType === 'percentage') {
        payload.allocationPercentage = parseFloat(formData.allocationPercentage);
      } else {
        payload.fixedAmount = parseFloat(formData.fixedAmount);
      }

      if (category) {
        await axios.put(`/api/categories/${category.id}`, payload);
        toast.success('Category updated successfully');
      } else {
        await axios.post('/api/categories', payload);
        toast.success('Category created successfully');
      }
      
      onSuccess();
    } catch (error) {
      const message = error.response?.data?.error || 'Operation failed';
      toast.error(message);
      if (error.response?.data?.errors) {
        const apiErrors = {};
        error.response.data.errors.forEach(err => {
          apiErrors[err.param] = err.msg;
        });
        setErrors(apiErrors);
      }
    } finally {
      setLoading(false);
    }
  };

  const presetColors = [
    '#EF4444', '#F59E0B', '#10B981', '#3B82F6', 
    '#8B5CF6', '#EC4899', '#6B7280', '#059669'
  ];

  const calculatePreview = () => {
    if (formData.allocationType === 'percentage' && formData.allocationPercentage && monthlySalary) {
      return (monthlySalary * parseFloat(formData.allocationPercentage)) / 100;
    } else if (formData.allocationType === 'fixed' && formData.fixedAmount) {
      return parseFloat(formData.fixedAmount);
    }
    return 0;
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  return (
    <div className="category-editor-overlay">
      <div className="category-editor-modal">
        <div className="editor-header">
          <h3 className="editor-title">
            {category ? 'Edit Category' : 'Add New Category'}
          </h3>
          <button 
            className="editor-close"
            onClick={onCancel}
            aria-label="Close"
          >
            <FiX size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="editor-form">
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
            <label className="form-label">Allocation Type</label>
            <div className="allocation-type-selector">
              <label className={`allocation-option ${formData.allocationType === 'percentage' ? 'active' : ''}`}>
                <input
                  type="radio"
                  name="allocationType"
                  value="percentage"
                  checked={formData.allocationType === 'percentage'}
                  onChange={handleInputChange}
                />
                <div className="option-content">
                  <FiPercent size={20} />
                  <span>Percentage</span>
                </div>
              </label>
              <label className={`allocation-option ${formData.allocationType === 'fixed' ? 'active' : ''}`}>
                <input
                  type="radio"
                  name="allocationType"
                  value="fixed"
                  checked={formData.allocationType === 'fixed'}
                  onChange={handleInputChange}
                />
                <div className="option-content">
                  <FiDollarSign size={20} />
                  <span>Fixed Amount</span>
                </div>
              </label>
            </div>
          </div>

          {formData.allocationType === 'percentage' ? (
            <div className="form-group">
              <label htmlFor="allocationPercentage" className="form-label">
                Percentage of Salary
              </label>
              <div className="input-with-suffix">
                <input
                  type="number"
                  id="allocationPercentage"
                  name="allocationPercentage"
                  value={formData.allocationPercentage}
                  onChange={handleInputChange}
                  className={`form-input ${errors.allocationPercentage ? 'form-input-error' : ''}`}
                  placeholder="25"
                  min="0"
                  max="100"
                  step="0.1"
                />
                <span className="input-suffix">%</span>
              </div>
              {errors.allocationPercentage && (
                <div className="form-error">{errors.allocationPercentage}</div>
              )}
              {formData.allocationPercentage && monthlySalary && (
                <div className="allocation-preview">
                  Preview: {formatCurrency(calculatePreview())} per month
                </div>
              )}
            </div>
          ) : (
            <div className="form-group">
              <label htmlFor="fixedAmount" className="form-label">
                Fixed Amount
              </label>
              <div className="input-with-prefix">
                <span className="input-prefix">₹</span>
                <input
                  type="number"
                  id="fixedAmount"
                  name="fixedAmount"
                  value={formData.fixedAmount}
                  onChange={handleInputChange}
                  className={`form-input ${errors.fixedAmount ? 'form-input-error' : ''}`}
                  placeholder="5000"
                  min="0"
                  step="0.01"
                />
              </div>
              {errors.fixedAmount && (
                <div className="form-error">{errors.fixedAmount}</div>
              )}
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Category Color</label>
            <div className="color-selector">
              <div className="color-presets">
                {presetColors.map(color => (
                  <button
                    key={color}
                    type="button"
                    className={`color-preset ${formData.color === color ? 'active' : ''}`}
                    style={{ backgroundColor: color }}
                    onClick={() => setFormData(prev => ({ ...prev, color }))}
                    aria-label={`Select color ${color}`}
                  />
                ))}
              </div>
              <div className="custom-color">
                <input
                  type="color"
                  name="color"
                  value={formData.color}
                  onChange={handleInputChange}
                  className="color-input"
                />
                <span className="color-value">{formData.color}</span>
              </div>
            </div>
          </div>

          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onCancel}
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading}
            >
              {loading ? 'Saving...' : (category ? 'Update' : 'Create')} Category
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CategoryEditor;