import React, { useEffect, useState } from 'react';
import { FcGoogle } from 'react-icons/fc';
import { toast } from 'react-toastify';
import './GoogleSignIn.css';

const GoogleSignIn = ({ onSuccess, onError, text = "Continue with Google" }) => {
  const [isConfigured, setIsConfigured] = useState(true);

  useEffect(() => {
    // Check if Google OAuth is configured
    const checkGoogleConfig = async () => {
      try {
        // Use a more specific endpoint that won't cause redirect
        const response = await fetch('/api/auth/profile', {
          method: 'HEAD'
        });
        // If we can reach the auth endpoints, Google might be configured
        // But we'll still show the fallback if Google auth fails
      } catch (error) {
        console.log('Auth endpoint check failed:', error);
        setIsConfigured(false);
      }
    };

    checkGoogleConfig();
  }, []);

  const handleGoogleSignIn = () => {
    if (!isConfigured) {
      toast.error('Google Sign-In is not configured. Please use email/password login.');
      return;
    }

    // Redirect to Google OAuth
    window.location.href = '/api/auth/google';
  };

  if (!isConfigured) {
    return (
      <div className="google-signin-unavailable">
        <p>Google Sign-In is currently unavailable. Please use email/password authentication below.</p>
      </div>
    );
  }

  return (
    <div className="google-signin-wrapper">
      <button
        type="button"
        className="google-signin-button"
        onClick={handleGoogleSignIn}
      >
        <FcGoogle size={24} />
        <span>{text}</span>
      </button>
      
      <div className="google-signin-benefits">
        <div className="benefit-item">
          <span className="benefit-icon">⚡</span>
          <span>Instant access</span>
        </div>
        <div className="benefit-item">
          <span className="benefit-icon">🔒</span>
          <span>Secure & trusted</span>
        </div>
        <div className="benefit-item">
          <span className="benefit-icon">📱</span>
          <span>No password needed</span>
        </div>
      </div>
    </div>
  );
};

export default GoogleSignIn;