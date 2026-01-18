import React, { useState, useRef } from 'react';
import axios from '../../utils/axiosConfig';
import { toast } from 'react-toastify';
import { FiX, FiUser, FiDollarSign, FiSave } from 'react-icons/fi';
import { useAuth } from '../../contexts/AuthContext';
import './ProfileEditModal.css';

const ProfileEditModal = ({ onClose, onSuccess }) => {
  const { user, setUser } = useAuth();
  const [formData, setFormData] = useState({
    name: user?.name || '',
    monthlySalary: user?.monthlySalary || ''
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const submitInProgress = useRef(false);

  const handleInputChange = (e) => {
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
    
    if (formData.name && formData.name.trim().length === 0) {
      newErrors.name = 'Name cannot be empty';
    }
    
    if (formData.name && formData.name.length > 100) {
      newErrors.name = 'Name must be less than 100 characters';
    }
    
    if (formData.monthlySalary && (isNaN(formData.monthlySalary) || parseFloat(formData.monthlySalary) < 0)) {
      newErrors.monthlySalary = 'Monthly salary must be a positive number';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Prevent double submission
    if (submitInProgress.current || loading) {
      return;
    }
    
    if (!validateForm()) return;

    submitInProgress.current = true;
    setLoading(true);
    setErrors({});

    try {
      // Prepare update data (only include changed fields)
      const updateData = {};
      
      if (formData.name !== (user?.name || '')) {
        updateData.name = formData.name.trim();
      }
      
      if (formData.monthlySalary !== '' && parseFloat(formData.monthlySalary) !== (user?.monthlySalary || 0)) {
        updateData.monthlySalary = parseFloat(formData.monthlySalary);
      }

      console.log('Frontend update data:', updateData);
      console.log('Form data:', formData);
      console.log('Current user:', user);

      // Check if there are any changes
      if (Object.keys(updateData).length === 0) {
        toast.info('No changes to save');
        onClose();
        return;
      }

      console.log('Submitting profile update:', updateData);
      console.log('Current user:', user);
      console.log('Token exists:', !!localStorage.getItem('token'));

      const response = await axios.put('/api/auth/profile', updateData);

      console.log('Profile update response:', response);

      if (response.status === 200) {
        // Update user context with new data
        setUser(response.data.user);
        
        // Show appropriate success message
        if (response.data.salaryChanged) {
          toast.success('Profile updated and budget categories reallocated successfully!');
        } else {
          toast.success('Profile updated successfully');
        }
        
        onSuccess && onSuccess(response.data.user);
        onClose();
      }
    } catch (error) {
      console.error('Profile update error:', error);
      console.error('Error response:', error.response);
      console.error('Error request:', error.request);
      
      let message = 'Failed to update profile';
      
      if (error.response) {
        const status = error.response.status;
        const serverMessage = error.response.data?.error;
        
        console.log('Server error status:', status);
        console.log('Server error message:', serverMessage);
        
        if (status === 400) {
          message = serverMessage || 'Please check your information and try again';
          // Handle validation errors
          if (error.response.data?.details) {
            const fieldErrors = {};
            error.response.data.details.forEach(detail => {
              if (detail.includes('name')) fieldErrors.name = detail;
              if (detail.includes('salary')) fieldErrors.monthlySalary = detail;
            });
            setErrors(fieldErrors);
          }
        } else if (status === 401) {
          message = 'Your session has expired. Please log in again.';
        } else if (status === 404) {
          message = 'Route not found. Please check your connection.';
        } else if (status >= 500) {
          message = 'Server error. Please try again later.';
        } else {
          message = serverMessage || message;
        }
      } else if (error.request) {
        console.log('Network error - no response received');
        message = 'Network error. Please check your internet connection.';
      }
      
      toast.error(message);
      setErrors({ general: message });
    } finally {
      setLoading(false);
      submitInProgress.current = false;
    }
  };

  const handleOverlayClick = (e) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  return (
    <div className="profile-edit-overlay" onClick={handleOverlayClick}>
      <div className="profile-edit-modal">
        <div className="modal-header">
          <div className="header-content">
            <div className="header-icon">
              <FiUser size={24} />
            </div>
            <div>
              <h2 className="modal-title">Edit Profile</h2>
              <p className="modal-subtitle">Update your account information</p>
            </div>
          </div>
          <button className="close-btn" onClick={onClose} disabled={loading}>
            <FiX size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-content">
          {errors.general && (
            <div className="error-banner">
              {errors.general}
            </div>
          )}

          <div className="form-group">
            <label htmlFor="name" className="form-label">
              <FiUser size={16} />
              Full Name
            </label>
            <input
              type="text"
              id="name"
              name="name"
              value={formData.name}
              onChange={handleInputChange}
              className={`form-input ${errors.name ? 'form-input-error' : ''}`}
              placeholder="Enter your full name"
              disabled={loading}
            />
            {errors.name && (
              <div className="form-error">{errors.name}</div>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="monthlySalary" className="form-label">
              <FiDollarSign size={16} />
              Monthly Salary (₹)
            </label>
            <input
              type="number"
              id="monthlySalary"
              name="monthlySalary"
              value={formData.monthlySalary}
              onChange={handleInputChange}
              className={`form-input ${errors.monthlySalary ? 'form-input-error' : ''}`}
              placeholder="Enter your monthly salary"
              min="0"
              step="0.01"
              disabled={loading}
            />
            {errors.monthlySalary && (
              <div className="form-error">{errors.monthlySalary}</div>
            )}
            <div className="form-help">
              This helps us provide better budget recommendations. 
              <strong>Note:</strong> Changing your salary will automatically reallocate your existing budget categories.
            </div>
          </div>

          <div className="readonly-info">
            <div className="info-item">
              <span className="info-label">Email Address:</span>
              <span className="info-value">{user?.email}</span>
            </div>
            <div className="info-note">
              Email address cannot be changed. Contact support if you need to update your email.
            </div>
          </div>

          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading || submitInProgress.current}
            >
              <FiSave size={16} />
              {loading ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ProfileEditModal;