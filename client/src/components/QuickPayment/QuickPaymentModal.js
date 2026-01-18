import { useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { FiX, FiCheck, FiExternalLink } from 'react-icons/fi';
import UpiAppSelector from './UpiAppSelector';
import './QuickPaymentModal.css';

const QuickPaymentModal = ({ category, fixedExpense, onSuccess, onCancel }) => {
  const [step, setStep] = useState(1); // 1: Amount, 2: UPI App, 3: Confirmation
  const [formData, setFormData] = useState({
    amount: fixedExpense ? fixedExpense.amount.toString() : '',
    description: fixedExpense ? `Payment for ${fixedExpense.category_name}` : ''
  });
  const [selectedUpiApp, setSelectedUpiApp] = useState(null);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  // Determine if this is a fixed expense or variable category
  const isFixedExpense = !!fixedExpense;
  const expenseType = isFixedExpense ? 'Fixed' : 'Variable';
  const expenseName = isFixedExpense ? fixedExpense.category_name : category.name;
  const availableAmount = isFixedExpense ? fixedExpense.amount : (category.remainingAmount || 0);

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

  const validateAmount = () => {
    const newErrors = {};
    
    if (!formData.amount) {
      newErrors.amount = 'Amount is required';
    } else if (isNaN(formData.amount) || parseFloat(formData.amount) <= 0) {
      newErrors.amount = 'Please enter a valid amount';
    } else if (!isFixedExpense && parseFloat(formData.amount) > availableAmount) {
      newErrors.amount = `Amount cannot exceed available balance (₹${availableAmount.toFixed(2)})`;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleAmountNext = () => {
    if (!validateAmount()) return;
    setStep(2);
  };

  const handlePaymentConfirmation = async (completed) => {
    if (completed) {
      setLoading(true);
      try {
        if (isFixedExpense) {
          // Handle fixed expense payment
          await axios.post('/api/transactions/fixed-expense', {
            fixedExpenseId: fixedExpense.id,
            amount: parseFloat(formData.amount),
            description: formData.description,
            paymentMethod: 'UPI',
            upiApp: selectedUpiApp?.name || 'UPI',
            status: 'user-confirmed'
          });
        } else {
          // Handle variable category payment
          await axios.post('/api/upi/confirm-payment', {
            categoryId: category.id,
            amount: parseFloat(formData.amount),
            description: formData.description,
            upiApp: selectedUpiApp?.name || 'UPI'
          });
        }

        toast.success('Payment confirmed successfully!');
        onSuccess();
      } catch (error) {
        const message = error.response?.data?.error || 'Failed to confirm payment';
        toast.error(message);
      } finally {
        setLoading(false);
      }
    } else {
      // Payment not completed, go back to UPI selection
      setStep(2);
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amount);
  };

  const getStepTitle = () => {
    switch (step) {
      case 1: return 'Enter Payment Amount';
      case 2: return 'Choose UPI App';
      case 3: return 'Confirm Payment';
      default: return 'Quick Payment';
    }
  };

  return (
    <div className="quick-payment-overlay">
      <div className="quick-payment-modal">
        <div className="payment-header">
          <div className="payment-title-section">
            <h3 className="payment-title">{getStepTitle()}</h3>
            <div className="category-info">
              <div 
                className="category-color"
                style={{ backgroundColor: isFixedExpense ? '#EF4444' : (category?.color || '#354A21') }}
              />
              <span className="category-name">
                {expenseName}
                <span className={`expense-badge ${isFixedExpense ? 'fixed-badge' : 'variable-badge'}`}>
                  {expenseType}
                </span>
              </span>
              <span className="available-balance">
                {isFixedExpense ? 
                  `Amount: ${formatCurrency(availableAmount)}` : 
                  `Available: ${formatCurrency(availableAmount)}`
                }
              </span>
            </div>
          </div>
          <button 
            className="payment-close"
            onClick={onCancel}
            aria-label="Close"
          >
            <FiX size={20} />
          </button>
        </div>

        <div className="payment-content">
          {step === 1 && (
            <div className="step-content">
              <div className="form-group">
                <label htmlFor="amount" className="form-label">
                  Payment Amount (₹)
                </label>
                <input
                  type="number"
                  id="amount"
                  name="amount"
                  value={formData.amount}
                  onChange={handleInputChange}
                  className={`form-input amount-input ${errors.amount ? 'form-input-error' : ''}`}
                  placeholder="0.00"
                  min="0"
                  step="0.01"
                  autoFocus
                />
                {errors.amount && (
                  <div className="form-error">{errors.amount}</div>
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
                  onChange={handleInputChange}
                  className="form-input"
                  placeholder="What's this payment for?"
                  maxLength="255"
                />
              </div>

              <div className="quick-amounts">
                <span className="quick-amounts-label">Quick amounts:</span>
                <div className="quick-amounts-buttons">
                  {(isFixedExpense ? 
                    [Math.round(availableAmount * 0.25), Math.round(availableAmount * 0.5), Math.round(availableAmount * 0.75), availableAmount] :
                    [100, 500, 1000, 2000]
                  ).map(amount => (
                    <button
                      key={amount}
                      type="button"
                      className="quick-amount-btn"
                      onClick={() => setFormData(prev => ({ ...prev, amount: amount.toString() }))}
                      disabled={!isFixedExpense && amount > availableAmount}
                    >
                      ₹{amount}
                    </button>
                  ))}
                </div>
              </div>

              <div className="step-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={onCancel}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleAmountNext}
                  disabled={!formData.amount}
                >
                  Continue
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="step-content">
              <div className="payment-summary">
                <div className="summary-item">
                  <span className="summary-label">Amount:</span>
                  <span className="summary-value">{formatCurrency(parseFloat(formData.amount))}</span>
                </div>
                {formData.description && (
                  <div className="summary-item">
                    <span className="summary-label">Description:</span>
                    <span className="summary-value">{formData.description}</span>
                  </div>
                )}
              </div>

              <UpiAppSelector 
                paymentData={{
                  pa: 'smartkharch@upi', // Your UPI ID
                  pn: 'SmartKharch',
                  am: formData.amount,
                  tn: formData.description || `Payment to ${expenseName}`,
                  tr: `TXN${Date.now()}`
                }}
                onPaymentResult={(result) => {
                  if (result.success) {
                    if (result.userConfirmed) {
                      // User manually confirmed payment
                      handlePaymentConfirmation(true);
                    } else {
                      // App redirect successful, show confirmation step
                      setSelectedUpiApp({ name: result.app });
                      setStep(3);
                    }
                  } else {
                    toast.error(result.error || 'Payment failed');
                  }
                }}
                onCancel={() => setStep(1)}
              />

              <div className="step-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setStep(1)}
                >
                  Back
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="step-content">
              <div className="confirmation-content">
                <div className="confirmation-icon">
                  <FiExternalLink size={48} />
                </div>
                <h4 className="confirmation-title">Payment Redirected</h4>
                <p className="confirmation-description">
                  You were redirected to {selectedUpiApp?.name || 'your UPI app'} to complete the payment.
                </p>

                <div className="payment-details">
                  <div className="detail-item">
                    <span className="detail-label">Amount:</span>
                    <span className="detail-value">{formatCurrency(parseFloat(formData.amount))}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Category:</span>
                    <span className="detail-value">
                      {expenseName}
                      <span className={`expense-badge ${isFixedExpense ? 'fixed-badge' : 'variable-badge'}`}>
                        {expenseType}
                      </span>
                    </span>
                  </div>
                  {formData.description && (
                    <div className="detail-item">
                      <span className="detail-label">Description:</span>
                      <span className="detail-value">{formData.description}</span>
                    </div>
                  )}
                </div>

                <div className="confirmation-question">
                  <p>Did you complete the payment successfully?</p>
                </div>
              </div>

              <div className="confirmation-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => handlePaymentConfirmation(false)}
                  disabled={loading}
                >
                  No, Try Again
                </button>
                <button
                  type="button"
                  className="btn btn-success"
                  onClick={() => handlePaymentConfirmation(true)}
                  disabled={loading}
                >
                  <FiCheck size={16} />
                  {loading ? 'Confirming...' : 'Yes, Completed'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default QuickPaymentModal;