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
        const response = await fetch('/api/auth/google');
        if (response.status === 400) {
          setIsConfigured(false);
        }
      } catch (error) {
        console.log('Google OAuth check failed:', error);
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
    return null; // Don't render the button if Google OAuth is not configured
  }

  return (
    <button
      type="button"
      className="google-signin-button"
      onClick={handleGoogleSignIn}
    >
      <FcGoogle size={20} />
      <span>{text}</span>
    </button>
  );
};

export default GoogleSignIn;