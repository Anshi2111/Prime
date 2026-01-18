import React, { useState } from 'react';
import { toast } from 'react-toastify';
import { FiX, FiCreditCard, FiDollarSign, FiCalendar, FiFileText } from 'react-icons/fi';
import axios from 'axios';
import UpiAppSelector from './UpiAppSelector';
import './FixedExpensePaymentModal.css';

const FixedExpensePaymentModal = ({ fixedExpense, onSuccess, onCancel }) => {
  const [amount, setAmount] = useState(fixedExpense.amount.toString());
  const [description, setDescription] = useState(`Payment for ${fixedExpense.category_name}`);
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [selectedUpiApp, setSelectedUpiApp] = useState('');
  const [transactionDate, setTransactionDate] = useState(new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(false);
  const [showUpiSelector, setShowUpiSelector] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!amount || parseFloat(amount) <= 0) {
      toast.error('Please enter a valid amount');
      return;
    }

    if (paymentMethod === 'UPI' && !selectedUpiApp) {
      toast.error('Please select a UPI app');
      return;
    }

    setLoading(true);

    try {
      // Create a transaction for the fixed expense
      const response = await axios.post('/api/transactions/fixed-expense', {
        fixedExpenseId: fixedExpense.id,
        amount: parseFloat(amount),
        description,
        paymentMethod,
        upiApp: selectedUpiApp,
        transactionDate,
        status: 'user-confirmed'
      });

      toast.success('Fixed expense payment recorded successfully!');
      onSuccess();
    } catch (error) {
      console.error('Payment error:', error);
      const message = error.response?.data?.error || 'Failed to record payment';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const handleUpiPayment = () => {
    if (!selectedUpiApp) {
      toast.error('Please select a UPI app');
      return;
    }
    setShowUpiSelector(true);
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(value);
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content fixed-expense-payment-modal">
        <div className="modal-header">
          <div className="modal-title-section">
            <div className="fixed-expense-icon">
              <FiCreditCard size={24} />
            </div>
            <div>
              <h2 className="modal-title">Pay Fixed Expense</h2>
              <p className="modal-subtitle">{fixedExpense.category_name}</p>
            </div>
          </div>
          <button className="modal-close" onClick={onCancel}>
            <FiX size={20} />
          </button>
        </div>

        <div className="modal-body">
          <div className="expense-info">
            <div className="expense-detail">
              <span className="label">Monthly Amount:</span>
              <span className="value">{formatCurrency(fixedExpense.amount)}</span>
            </div>
            {fixedExpense.description && (
              <div className="expense-detail">
                <span className="label">Description:</span>
                <span className="value">{fixedExpense.description}</span>
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="payment-form">
            <div className="form-group">
              <label htmlFor="amount">
                <FiDollarSign size={16} />
                Payment Amount
              </label>
              <input
                type="number"
                id="amount"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Enter amount"
                min="0"
                step="0.01"
                required
              />
              <small className="form-hint">
                You can pay partial or full amount
              </small>
            </div>

            <div className="form-group">
              <label htmlFor="description">
                <FiFileText size={16} />
                Description
              </label>
              <input
                type="text"
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Payment description"
                maxLength={100}
              />
            </div>

            <div className="form-group">
              <label htmlFor="transactionDate">
                <FiCalendar size={16} />
                Transaction Date
              </label>
              <input
                type="date"
                id="transactionDate"
                value={transactionDate}
                onChange={(e) => setTransactionDate(e.target.value)}
                max={new Date().toISOString().split('T')[0]}
                required
              />
            </div>

            <div className="form-group">
              <label>Payment Method</label>
              <div className="payment-methods">
                <label className="payment-method-option">
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="UPI"
                    checked={paymentMethod === 'UPI'}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                  />
                  <span>UPI</span>
                </label>
                <label className="payment-method-option">
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="Cash"
                    checked={paymentMethod === 'Cash'}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                  />
                  <span>Cash</span>
                </label>
                <label className="payment-method-option">
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="Card"
                    checked={paymentMethod === 'Card'}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                  />
                  <span>Card</span>
                </label>
                <label className="payment-method-option">
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="Bank Transfer"
                    checked={paymentMethod === 'Bank Transfer'}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                  />
                  <span>Bank Transfer</span>
                </label>
              </div>
            </div>

            {paymentMethod === 'UPI' && (
              <div className="form-group">
                <label>UPI App</label>
                <UpiAppSelector
                  selectedApp={selectedUpiApp}
                  onAppSelect={setSelectedUpiApp}
                />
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
                disabled={loading}
              >
                {loading ? 'Recording...' : `Pay ${formatCurrency(parseFloat(amount) || 0)}`}
              </button>
            </div>
          </form>
        </div>

        {showUpiSelector && (
          <UpiAppSelector
            selectedApp={selectedUpiApp}
            onAppSelect={setSelectedUpiApp}
            onClose={() => setShowUpiSelector(false)}
          />
        )}
      </div>
    </div>
  );
};

export default FixedExpensePaymentModal;