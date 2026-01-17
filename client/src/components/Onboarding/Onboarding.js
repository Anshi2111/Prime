import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { toast } from 'react-toastify';
import axios from 'axios';
import { FiDollarSign, FiCheck } from 'react-icons/fi';
import './Onboarding.css';

const Onboarding = () => {
  const { user, fetchUserProfile } = useAuth();
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    monthlySalary: '',
    termsAccepted: false
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
    
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const validateStep1 = () => {
    const newErrors = {};
    
    if (!formData.monthlySalary) {
      newErrors.monthlySalary = 'Monthly salary is required';
    } else if (isNaN(formData.monthlySalary) || parseFloat(formData.monthlySalary) <= 0) {
      newErrors.monthlySalary = 'Please enter a valid salary amount';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const validateStep2 = () => {
    const newErrors = {};
    
    if (!formData.termsAccepted) {
      newErrors.termsAccepted = 'You must accept the terms and conditions to continue';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = () => {
    if (step === 1 && validateStep1()) {
      setStep(2);
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setStep(step - 1);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateStep2()) return;

    setLoading(true);
    try {
      await axios.post('/api/auth/onboarding', {
        monthlySalary: parseFloat(formData.monthlySalary),
        termsAccepted: formData.termsAccepted
      });

      toast.success('Welcome to SmartKarch! Your account is now set up.');
      await fetchUserProfile(); // Refresh user data
    } catch (error) {
      const message = error.response?.data?.error || 'Failed to complete onboarding';
      toast.error(message);
      setErrors({ general: message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="onboarding-container">
      <div className="onboarding-card">
        <div className="onboarding-header">
          <h1 className="onboarding-title">Welcome to SmartKarch!</h1>
          <p className="onboarding-subtitle">
            "Pehle frustrate ho lo, baad mein regret nahi"
          </p>
          <p className="onboarding-description">
            Let's set up your account to start managing your finances
          </p>
          <div className="progress-bar">
            <div className={`progress-step ${step >= 1 ? 'active' : ''}`}>1</div>
            <div className={`progress-line ${step >= 2 ? 'active' : ''}`}></div>
            <div className={`progress-step ${step >= 2 ? 'active' : ''}`}>2</div>
          </div>
        </div>

        <div className="onboarding-content">
          {step === 1 && (
            <div className="step-content">
              <div className="step-icon">
                <FiDollarSign size={48} />
              </div>
              <h2 className="step-title">Set Your Monthly Income</h2>
              <p className="step-description">
                This is required to create your budget categories. You cannot access the dashboard until your monthly income is set.
              </p>

              <div className="form-group">
                <label htmlFor="monthlySalary" className="form-label">
                  Monthly Income (₹) - Required
                </label>
                <input
                  type="number"
                  id="monthlySalary"
                  name="monthlySalary"
                  value={formData.monthlySalary}
                  onChange={handleInputChange}
                  className={`form-input ${errors.monthlySalary ? 'form-input-error' : ''}`}
                  placeholder="Enter your monthly income"
                  min="0"
                  step="0.01"
                />
                {errors.monthlySalary && (
                  <div className="form-error">{errors.monthlySalary}</div>
                )}
              </div>

              <div className="step-actions">
                <button
                  type="button"
                  className="btn btn-primary btn-lg w-full"
                  onClick={handleNext}
                  disabled={!formData.monthlySalary}
                >
                  Continue
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="step-content">
              <div className="step-icon">
                <FiCheck size={48} />
              </div>
              <h2 className="step-title">Terms & Conditions</h2>
              <p className="step-description">
                Please review and accept our terms to continue
              </p>

              <div className="terms-box">
                <h3>🚨 CRITICAL FINANCIAL DISCLAIMERS:</h3>
                <ul>
                  <li><strong>NO Bank Account Access:</strong> SmartKarch does NOT access, store, or interact with your bank accounts in any way.</li>
                  <li><strong>NO UPI PIN Collection:</strong> We never ask for or store your UPI PINs, bank passwords, or any banking credentials.</li>
                  <li><strong>UPI Redirection Only:</strong> Payments happen ONLY through redirection to your chosen UPI app (Google Pay, PhonePe, Paytm, etc.).</li>
                  <li><strong>Manual Payment Confirmation:</strong> You must manually confirm payment completion. We cannot auto-detect payment status.</li>
                  <li><strong>NO Payment Responsibility:</strong> SmartKarch is NOT responsible for payment failures, delays, wrong payments, or any financial losses.</li>
                  <li><strong>Budget Tool Only:</strong> This is a budgeting and expense tracking tool, NOT a payment processor or financial service.</li>
                </ul>
              </div>

              <div className="form-group">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    name="termsAccepted"
                    checked={formData.termsAccepted}
                    onChange={handleInputChange}
                    className="checkbox-input"
                  />
                  <span className="checkbox-text">
                    I have read and accept the terms and conditions above
                  </span>
                </label>
                {errors.termsAccepted && (
                  <div className="form-error">{errors.termsAccepted}</div>
                )}
              </div>

              {errors.general && (
                <div className="form-error mb-4">
                  {errors.general}
                </div>
              )}

              <div className="step-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleBack}
                  disabled={loading}
                >
                  Back
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  onClick={handleSubmit}
                  disabled={!formData.termsAccepted || loading}
                >
                  {loading ? 'Setting up...' : 'Complete Setup'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Onboarding;