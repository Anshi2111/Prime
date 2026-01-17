import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './UpiAppSelector.css';

const UpiAppSelector = ({ onSelect }) => {
  const [upiApps, setUpiApps] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchUpiApps();
  }, []);

  const fetchUpiApps = async () => {
    try {
      const response = await axios.get('/api/upi/apps');
      setUpiApps(response.data.upiApps);
    } catch (error) {
      console.error('Failed to fetch UPI apps:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAppSelect = (app) => {
    onSelect(app);
  };

  if (loading) {
    return (
      <div className="upi-selector-loading">
        <div className="loading-spinner">Loading UPI apps...</div>
      </div>
    );
  }

  return (
    <div className="upi-app-selector">
      <h4 className="selector-title">Choose your UPI app:</h4>
      <p className="selector-description">
        Select your preferred UPI app to complete the payment
      </p>
      
      <div className="upi-apps-grid">
        {upiApps.map(app => (
          <button
            key={app.id}
            className="upi-app-button"
            onClick={() => handleAppSelect(app)}
          >
            <div className="app-icon">
              {app.icon}
            </div>
            <div className="app-info">
              <div className="app-name">{app.name}</div>
              <div className="app-scheme">{app.scheme}</div>
            </div>
          </button>
        ))}
      </div>

      <div className="upi-disclaimer">
        <p>
          <strong>Important:</strong> You will be redirected to your selected UPI app. 
          Please verify all payment details before confirming the transaction.
        </p>
      </div>
    </div>
  );
};

export default UpiAppSelector;