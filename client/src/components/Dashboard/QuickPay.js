import React, { useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { FiX, FiCreditCard } from 'react-icons/fi';
import './QuickPay.css';

const QuickPay = ({ categories, onSuccess, onCancel }) => {
  const [formData, setFormData] = useState({
    categoryId: '',
    amount: '',
    description: ''
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    
    // Clear error when user starts typing
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.categoryId) {
      newErrors.categoryId = 'Please select a category';
    }

    if (!formData.amount) {
      newErrors.amount = 'Amount is required';
    } else if (isNaN(formData.amount) || parseFloat(formData.amount) <= 0) {
      newErrors.amount = 'Please enter a valid amount';
    } else {
      const selectedCategory = categories.find(cat => cat.id === parseInt(formData.categoryId));
      if (selectedCategory && parseFloat(formData.amount) > selectedCategory.current_balance) {
        newErrors.amount = `Insufficient balance. Available: ₹${selectedCategory.current_balance.toFixed(2)}`;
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
      const response = await axios.post('/api/payments/initiate', {
        categoryId: parseInt(formData.categoryId),
        amount: parseFloat(formData.amount),
        description: formData.description
      });

      const { transactionId, upiIntent } = response.data;
      
      // Open UPI app
      window.location.href = upiIntent;
      
      // Show success message
      toast.success('Payment initiated! Complete the payment in your UPI app.');
      
      // For demo purposes, we'll simulate a successful payment after 3 seconds
      setTimeout(async () => {
        try {
          await axios.post('/api/payments/callback', {
            transactionId,
            status: 'success',
            upiTransactionId: `UPI${Date.now()}`
          });
          
          toast.success('Payment completed successfully!');
          onSuccess();
        } catch (error) {
          console.error('Payment callback error:', error);
          toast.error('Payment verification failed');
        }
      }, 3000);
      
    } catch (error) {
      console.error('Payment initiation error:', error);
      const message = error.response?.data?.error || 'Failed to initiate payment';
      toast.error(message);
      
      if (error.response?.data?.availableBalance !== undefined) {
        setErrors({
          amount: `Insufficient balance. Available: ₹${error.response.data.availableBalance.toFixed(2)}`
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const selectedCategory = categories.find(cat => cat.id === parseInt(formData.categoryId));

  return (
    <div className="quick-pay-overlay">
      <div className="quick-pay-modal">
        <div className="quick-pay-header">
          <h3 className="quick-pay-title">
            <FiCreditCard size={20} />
            Quick Payment
          </h3>
          <button 
            className="quick-pay-close"
            onClick={onCancel}
            aria-label="Close"
          >
            <FiX size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="quick-pay-form">
          <div className="form-group">
            <label htmlFor="categoryId" className="form-label">
              Category
            </label>
            <select
              id="categoryId"
              name="categoryId"
              value={formData.categoryId}
              onChange={handleChange}
              className={`form-input ${errors.categoryId ? 'form-input-error' : ''}`}
            >
              <option value="">Select a category</option>
              {categories.map(category => (
                <option key={category.id} value={category.id}>
                  {category.name} (₹{category.current_balance.toFixed(2)})
                </option>
              ))}
            </select>
            {errors.categoryId && (
              <div className="form-error">{errors.categoryId}</div>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="amount" className="form-label">
              Amount (₹)
            </label>
            <input
              type="number"
              id="amount"
              name="amount"
              value={formData.amount}
              onChange={handleChange}
              className={`form-input ${errors.amount ? 'form-input-error' : ''}`}
              placeholder="Enter amount"
              min="0"
              step="0.01"
            />
            {errors.amount && (
              <div className="form-error">{errors.amount}</div>
            )}
            {selectedCategory && (
              <div className="balance-info">
                Available: ₹{selectedCategory.current_balance.toFixed(2)}
              </div>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="description" className="form-label">
              Description (Optional)
            </label>
            <input
              type="text"
              id="description"
              name="description"
              value={formData.description}
              onChange={handleChange}
              className="form-input"
              placeholder="What's this payment for?"
              maxLength="255"
            />
          </div>

          <div className="quick-pay-actions">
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
              disabled={loading || !formData.categoryId || !formData.amount}
            >
              {loading ? 'Processing...' : 'Pay Now'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default QuickPay;