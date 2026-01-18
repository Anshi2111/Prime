import React, { useState } from 'react';
import { toast } from 'react-toastify';
import { FiX, FiCheck, FiX as FiXCircle, FiClock, FiAlertCircle } from 'react-icons/fi';
import axios from 'axios';
import './TransactionStatusModal.css';

const TransactionStatusModal = ({ transaction, onSuccess, onCancel }) => {
  const [selectedStatus, setSelectedStatus] = useState(transaction.status);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);

  const statusOptions = [
    { 
      value: 'pending', 
      label: 'Pending', 
      icon: FiClock, 
      color: '#F59E0B',
      description: 'Transaction is waiting for processing'
    },
    { 
      value: 'user-confirmed', 
      label: 'User Confirmed', 
      icon: FiCheck, 
      color: '#3B82F6',
      description: 'User has confirmed the transaction'
    },
    { 
      value: 'confirmed', 
      label: 'Confirmed', 
      icon: FiCheck, 
      color: '#10B981',
      description: 'Transaction has been confirmed by system'
    },
    { 
      value: 'success', 
      label: 'Success', 
      icon: FiCheck, 
      color: '#22C55E',
      description: 'Transaction completed successfully'
    },
    { 
      value: 'failed', 
      label: 'Failed', 
      icon: FiXCircle, 
      color: '#EF4444',
      description: 'Transaction failed to process'
    },
    { 
      value: 'cancelled', 
      label: 'Cancelled', 
      icon: FiAlertCircle, 
      color: '#6B7280',
      description: 'Transaction was cancelled'
    }
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (selectedStatus === transaction.status && !notes.trim()) {
      toast.info('No changes to update');
      return;
    }

    setLoading(true);

    try {
      const response = await axios.put(`/api/transactions/${transaction.id}/status`, {
        status: selectedStatus,
        notes: notes.trim() || undefined
      });

      toast.success(response.data.message);
      onSuccess();
    } catch (error) {
      console.error('Status update error:', error);
      const message = error.response?.data?.error || 'Failed to update transaction status';
      toast.error(message);
    } finally {
      setLoading(false);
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

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getCurrentStatusOption = () => {
    return statusOptions.find(option => option.value === transaction.status);
  };

  const getSelectedStatusOption = () => {
    return statusOptions.find(option => option.value === selectedStatus);
  };

  const currentStatusOption = getCurrentStatusOption();
  const selectedStatusOption = getSelectedStatusOption();

  return (
    <div className="modal-overlay">
      <div className="modal-content transaction-status-modal">
        <div className="modal-header">
          <div className="modal-title-section">
            <div className="transaction-icon">
              {currentStatusOption && <currentStatusOption.icon size={24} />}
            </div>
            <div>
              <h2 className="modal-title">Update Transaction Status</h2>
              <p className="modal-subtitle">Transaction #{transaction.id}</p>
            </div>
          </div>
          <button className="modal-close" onClick={onCancel}>
            <FiX size={20} />
          </button>
        </div>

        <div className="modal-body">
          {/* Transaction Details */}
          <div className="transaction-details">
            <div className="detail-row">
              <span className="label">Amount:</span>
              <span className="value amount">{formatCurrency(transaction.amount)}</span>
            </div>
            <div className="detail-row">
              <span className="label">Category:</span>
              <span className="value">{transaction.category_name || 'Unknown'}</span>
            </div>
            <div className="detail-row">
              <span className="label">Date:</span>
              <span className="value">{formatDate(transaction.transaction_date)}</span>
            </div>
            <div className="detail-row">
              <span className="label">Payment Method:</span>
              <span className="value">{transaction.payment_method || 'N/A'}</span>
            </div>
            {transaction.description && (
              <div className="detail-row">
                <span className="label">Description:</span>
                <span className="value">{transaction.description}</span>
              </div>
            )}
            <div className="detail-row">
              <span className="label">Current Status:</span>
              <span 
                className="value status-badge"
                style={{ color: currentStatusOption?.color }}
              >
                {currentStatusOption?.label}
              </span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="status-form">
            <div className="form-group">
              <label>New Status</label>
              <div className="status-options">
                {statusOptions.map(option => {
                  const IconComponent = option.icon;
                  return (
                    <label 
                      key={option.value} 
                      className={`status-option ${selectedStatus === option.value ? 'selected' : ''}`}
                    >
                      <input
                        type="radio"
                        name="status"
                        value={option.value}
                        checked={selectedStatus === option.value}
                        onChange={(e) => setSelectedStatus(e.target.value)}
                      />
                      <div className="status-content">
                        <div 
                          className="status-icon"
                          style={{ color: option.color }}
                        >
                          <IconComponent size={16} />
                        </div>
                        <div className="status-info">
                          <div className="status-label">{option.label}</div>
                          <div className="status-description">{option.description}</div>
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="notes">Notes (Optional)</label>
              <textarea
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add any notes about this status change..."
                rows={3}
                maxLength={200}
              />
              <small className="form-hint">
                {notes.length}/200 characters
              </small>
            </div>

            {selectedStatus !== transaction.status && (
              <div className="status-change-preview">
                <div className="change-indicator">
                  <span 
                    className="old-status"
                    style={{ color: currentStatusOption?.color }}
                  >
                    {currentStatusOption?.label}
                  </span>
                  <span className="arrow">→</span>
                  <span 
                    className="new-status"
                    style={{ color: selectedStatusOption?.color }}
                  >
                    {selectedStatusOption?.label}
                  </span>
                </div>
                <div className="change-description">
                  {selectedStatusOption?.description}
                </div>
              </div>
            )}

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
                disabled={loading || (selectedStatus === transaction.status && !notes.trim())}
              >
                {loading ? 'Updating...' : 'Update Status'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default TransactionStatusModal;