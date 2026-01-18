import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { FiFilter, FiDownload, FiClock, FiCheckCircle, FiXCircle, FiCheck, FiX, FiEdit3 } from 'react-icons/fi';
import LoadingSpinner from '../UI/LoadingSpinner';
import TransactionStatusModal from './TransactionStatusModal';
import './Transactions.css';

const Transactions = () => {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingStatus, setUpdatingStatus] = useState({});
  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [filters, setFilters] = useState({
    status: '',
    categoryId: ''
  });
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    pages: 0
  });

  const fetchCategories = useCallback(async () => {
    try {
      const response = await axios.get('/api/categories');
      setCategories(response.data.categories);
    } catch (error) {
      console.error('Failed to fetch categories:', error);
    }
  }, []);

  const fetchTransactions = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: pagination.page.toString(),
        limit: pagination.limit.toString()
      });

      if (filters.status) {
        params.append('status', filters.status);
      }
      if (filters.categoryId) {
        params.append('categoryId', filters.categoryId);
      }

      const response = await axios.get(`/api/transactions?${params}`);
      setTransactions(response.data.transactions);
      setPagination(prev => ({
        ...prev,
        ...response.data.pagination
      }));
    } catch (error) {
      console.error('Failed to fetch transactions:', error);
      toast.error('Failed to load transactions');
    } finally {
      setLoading(false);
    }
  }, [filters, pagination.page, pagination.limit]);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  useEffect(() => {
    fetchTransactions();
  }, [filters, pagination.page, fetchTransactions]);

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters(prev => ({
      ...prev,
      [name]: value
    }));
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  const clearFilters = () => {
    setFilters({
      status: '',
      categoryId: ''
    });
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  const handlePageChange = (newPage) => {
    setPagination(prev => ({ ...prev, page: newPage }));
  };

  const handleStatusUpdate = async (transactionId, newStatus) => {
    try {
      setUpdatingStatus(prev => ({ ...prev, [transactionId]: true }));
      
      const response = await axios.patch(`/api/transactions/${transactionId}/status`, {
        status: newStatus
      });

      // Update the transaction in the local state
      setTransactions(prev => prev.map(transaction => 
        transaction.id === transactionId 
          ? { ...transaction, status: newStatus }
          : transaction
      ));

      toast.success(response.data.message);
    } catch (error) {
      console.error('Failed to update transaction status:', error);
      
      // Handle specific error cases
      if (error.response?.status === 401) {
        toast.error('Session expired. Please log in again.');
      } else if (error.response?.status === 404) {
        toast.error('Transaction not found or already processed.');
      } else if (error.response?.status === 400) {
        toast.error(error.response?.data?.error || 'Invalid request. Transaction may already be processed.');
      } else {
        toast.error(error.response?.data?.error || 'Failed to update transaction status');
      }
    } finally {
      setUpdatingStatus(prev => ({ ...prev, [transactionId]: false }));
    }
  };

  const handleOpenStatusModal = (transaction) => {
    setSelectedTransaction(transaction);
    setShowStatusModal(true);
  };

  const handleStatusModalSuccess = () => {
    setShowStatusModal(false);
    setSelectedTransaction(null);
    fetchTransactions(); // Refresh the transactions list
  };

  const handleStatusModalCancel = () => {
    setShowStatusModal(false);
    setSelectedTransaction(null);
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'success':
        return <FiCheckCircle className="status-icon status-success" />;
      case 'failed':
        return <FiXCircle className="status-icon status-failed" />;
      case 'pending':
      default:
        return <FiClock className="status-icon status-pending" />;
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case 'success':
        return 'Completed';
      case 'failed':
        return 'Failed';
      case 'pending':
      default:
        return 'Pending';
    }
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

  if (loading && transactions.length === 0) {
    return <LoadingSpinner />;
  }

  return (
    <div className="transactions-page">
      <div className="transactions-header">
        <div>
          <h1 className="transactions-title">Transactions</h1>
          <p className="transactions-subtitle">
            View and manage your payment history
          </p>
        </div>
        <button className="btn btn-secondary">
          <FiDownload size={16} />
          Export
        </button>
      </div>

      {/* Filters */}
      <div className="transactions-filters">
        <div className="filters-header">
          <div className="filters-title">
            <FiFilter size={16} />
            Filters
          </div>
          {(filters.status || filters.categoryId) && (
            <button 
              className="btn btn-sm btn-secondary"
              onClick={clearFilters}
            >
              Clear Filters
            </button>
          )}
        </div>

        <div className="filters-grid">
          <div className="filter-group">
            <label htmlFor="status" className="filter-label">
              Status
            </label>
            <select
              id="status"
              name="status"
              value={filters.status}
              onChange={handleFilterChange}
              className="form-input"
            >
              <option value="">All Statuses</option>
              <option value="success">Completed</option>
              <option value="pending">Pending</option>
              <option value="failed">Failed</option>
            </select>
          </div>

          <div className="filter-group">
            <label htmlFor="categoryId" className="filter-label">
              Category
            </label>
            <select
              id="categoryId"
              name="categoryId"
              value={filters.categoryId}
              onChange={handleFilterChange}
              className="form-input"
            >
              <option value="">All Categories</option>
              {categories.map(category => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Transactions List */}
      <div className="transactions-list">
        {loading ? (
          <div className="loading-overlay">
            <LoadingSpinner size="small" message="Loading transactions..." />
          </div>
        ) : transactions.length === 0 ? (
          <div className="empty-state">
            <p>No transactions found.</p>
            {(filters.status || filters.categoryId) && (
              <button 
                className="btn btn-primary btn-sm mt-4"
                onClick={clearFilters}
              >
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Show pending transactions count */}
            {transactions.filter(t => t.status === 'pending').length > 0 && (
              <div className="pending-transactions-notice">
                <p>
                  {transactions.filter(t => t.status === 'pending').length} pending transaction(s) 
                  require your confirmation
                </p>
              </div>
            )}

            {transactions.map(transaction => (
              <div key={transaction.id} className="transaction-item">
                <div className="transaction-main">
                  <div className="transaction-info">
                    <div className="transaction-category">
                      <div 
                        className="category-color"
                        style={{ backgroundColor: transaction.category_color }}
                      />
                      <span className="category-name">
                        {transaction.category_name}
                      </span>
                    </div>
                    <div className="transaction-description">
                      {transaction.description || 'No description'}
                    </div>
                    <div className="transaction-date">
                      {formatDate(transaction.created_at)}
                    </div>
                  </div>

                  <div className="transaction-details">
                    <div className="transaction-amount">
                      ₹{transaction.amount.toFixed(2)}
                    </div>
                    <div className="transaction-status">
                      {getStatusIcon(transaction.status)}
                      <span className="status-text">
                        {getStatusText(transaction.status)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Confirmation buttons for pending transactions */}
                {transaction.status === 'pending' && (
                  <div className="transaction-actions">
                    <div className="confirmation-message">
                      Did you complete this payment?
                    </div>
                    <div className="confirmation-buttons">
                      <button
                        className="btn btn-success btn-sm"
                        onClick={() => handleStatusUpdate(transaction.id, 'success')}
                        disabled={updatingStatus[transaction.id]}
                      >
                        <FiCheck size={14} />
                        {updatingStatus[transaction.id] ? 'Confirming...' : 'Yes, Completed'}
                      </button>
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => handleStatusUpdate(transaction.id, 'failed')}
                        disabled={updatingStatus[transaction.id]}
                      >
                        <FiX size={14} />
                        {updatingStatus[transaction.id] ? 'Rejecting...' : 'No, Failed'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Edit Status Button - Available for all transactions */}
                <div className="transaction-actions">
                  <button
                    className="btn btn-outline btn-sm edit-status-btn"
                    onClick={() => handleOpenStatusModal(transaction)}
                    title="Edit transaction status"
                  >
                    <FiEdit3 size={14} />
                    Edit Status
                  </button>
                </div>

                {transaction.upi_transaction_id && (
                  <div className="transaction-meta">
                    <span className="meta-label">UPI ID:</span>
                    <span className="meta-value">{transaction.upi_transaction_id}</span>
                  </div>
                )}
              </div>
            ))}

            {/* Pagination */}
            {pagination.pages > 1 && (
              <div className="pagination">
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => handlePageChange(pagination.page - 1)}
                  disabled={pagination.page === 1}
                >
                  Previous
                </button>
                
                <div className="pagination-info">
                  Page {pagination.page} of {pagination.pages}
                </div>
                
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => handlePageChange(pagination.page + 1)}
                  disabled={pagination.page === pagination.pages}
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Transaction Status Modal */}
      {showStatusModal && selectedTransaction && (
        <TransactionStatusModal
          transaction={selectedTransaction}
          onSuccess={handleStatusModalSuccess}
          onCancel={handleStatusModalCancel}
        />
      )}
    </div>
  );
};

export default Transactions;