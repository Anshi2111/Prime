import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { initiateUpiPayment, detectMobileDevice, showUpiInstructions } from '../../utils/upiHandler';
import './UpiAppSelector.css';

const UpiAppSelector = ({ paymentData, onPaymentResult = () => {}, onCancel = () => {} }) => {
  const [upiApps, setUpiApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedApp, setSelectedApp] = useState(null);
  const [paymentInProgress, setPaymentInProgress] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);
  const [isMobile] = useState(detectMobileDevice());

  useEffect(() => {
    fetchUpiApps();
  }, []);

  const fetchUpiApps = async () => {
    try {
      const response = await axios.get('/api/upi/apps');
      setUpiApps(response.data.upiApps);
    } catch (error) {
      console.error('Failed to fetch UPI apps:', error);
      // Fallback to default apps
      setUpiApps([
        { id: 'gpay', name: 'Google Pay', scheme: 'Google Pay', icon: '💳' },
        { id: 'phonepe', name: 'PhonePe', scheme: 'PhonePe', icon: '📱' },
        { id: 'paytm', name: 'Paytm', scheme: 'Paytm', icon: '💰' },
        { id: 'bhim', name: 'BHIM', scheme: 'BHIM', icon: '🏦' }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleAppSelect = (app) => {
    if (paymentInProgress) return;
    
    setSelectedApp(app);
    setPaymentInProgress(true);

    // User-triggered payment initiation
    initiateUpiPayment(
      paymentData,
      app.scheme,
      (result) => {
        setPaymentInProgress(false);
        if (result.requiresConfirmation) {
          setShowInstructions(true);
        } else {
          if (typeof onPaymentResult === 'function') {
            onPaymentResult({
              success: true,
              app: app.name,
              message: result.message
            });
          }
        }
      },
      (error, details) => {
        setPaymentInProgress(false);
        if (details?.requiresManualAction) {
          setShowInstructions(true);
        } else {
          if (typeof onPaymentResult === 'function') {
            onPaymentResult({
              success: false,
              error,
              app: app.name
            });
          }
        }
      }
    );
  };

  const handlePaymentConfirmation = (completed) => {
    setShowInstructions(false);
    setPaymentInProgress(false);
    
    if (typeof onPaymentResult === 'function') {
      onPaymentResult({
        success: completed,
        app: selectedApp?.name,
        message: completed 
          ? 'Payment completed successfully' 
          : 'Payment was cancelled',
        userConfirmed: true
      });
    }
  };

  if (loading) {
    return (
      <div className="upi-selector-loading">
        <div className="loading-spinner">Loading UPI apps...</div>
      </div>
    );
  }

  if (showInstructions) {
    const instructions = showUpiInstructions(paymentData);
    
    return (
      <div className="upi-instructions">
        <h4>{instructions.title}</h4>
        <div className="payment-details">
          <p><strong>Amount:</strong> ₹{instructions.amount}</p>
          <p><strong>Pay to:</strong> {instructions.payeeName}</p>
          <p><strong>Note:</strong> {instructions.note}</p>
        </div>
        
        <div className="instructions-list">
          <h5>Follow these steps:</h5>
          <ol>
            {instructions.instructions.map((step, index) => (
              <li key={index}>{step}</li>
            ))}
          </ol>
        </div>
        
        <div className="confirmation-buttons">
          <button 
            className="btn-success"
            onClick={() => handlePaymentConfirmation(true)}
          >
            ✅ I have completed the payment
          </button>
          <button 
            className="btn-cancel"
            onClick={() => handlePaymentConfirmation(false)}
          >
            ❌ Cancel payment
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="upi-app-selector">
      <h4 className="selector-title">Choose your UPI app:</h4>
      <p className="selector-description">
        {isMobile 
          ? 'Select your preferred UPI app to complete the payment'
          : 'UPI payments work best on mobile devices. You can also scan QR code.'
        }
      </p>
      
      <div className="upi-apps-grid">
        {upiApps.map(app => (
          <button
            key={app.id}
            className={`upi-app-button ${paymentInProgress ? 'disabled' : ''}`}
            onClick={() => handleAppSelect(app)}
            disabled={paymentInProgress}
          >
            <div className="app-icon">
              {app.icon}
            </div>
            <div className="app-info">
              <div className="app-name">{app.name}</div>
              <div className="app-scheme">{app.scheme}</div>
            </div>
            {paymentInProgress && selectedApp?.id === app.id && (
              <div className="processing-indicator">Processing...</div>
            )}
          </button>
        ))}
      </div>

      <div className="upi-disclaimer">
        <p>
          <strong>Important:</strong> You will be redirected to your selected UPI app. 
          Please verify all payment details before confirming the transaction.
        </p>
        {!isMobile && (
          <p className="desktop-warning">
            <strong>Note:</strong> UPI payments work best on mobile devices. 
            On desktop, you may need to scan a QR code or use manual transfer.
          </p>
        )}
      </div>

      <div className="action-buttons">
        <button 
          className="btn-cancel"
          onClick={() => typeof onCancel === 'function' && onCancel()}
          disabled={paymentInProgress}
        >
          Cancel
        </button>
      </div>
    </div>
  );
};

export default UpiAppSelector;