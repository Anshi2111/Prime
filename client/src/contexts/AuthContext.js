import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import axios from '../utils/axiosConfig'; // Use configured axios
import { toast } from 'react-toastify';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isInitialized, setIsInitialized] = useState(false);
  const fetchingProfile = useRef(false);

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    delete axios.defaults.headers.common['Authorization'];
    setUser(null);
    fetchingProfile.current = false;
    toast.info('Logged out successfully');
  }, []);

  const fetchUserProfile = useCallback(async () => {
    // Prevent multiple simultaneous calls
    if (fetchingProfile.current) return;
    
    const token = localStorage.getItem('token');
    if (!token) {
      setLoading(false);
      return;
    }
    
    fetchingProfile.current = true;
    try {
      const response = await axios.get('/api/auth/profile');
      setUser(response.data.user);
    } catch (error) {
      console.error('Failed to fetch user profile:', error);
      // Interceptor will handle 401/403 errors automatically
      if (error.response?.status === 401 || error.response?.status === 403) {
        logout();
      }
    } finally {
      setLoading(false);
      fetchingProfile.current = false;
    }
  }, [logout]);

  useEffect(() => {
    if (isInitialized) return;
    
    const token = localStorage.getItem('token');
    if (token) {
      // Verify token and get user profile
      fetchUserProfile();
    } else {
      setLoading(false);
    }
    
    setIsInitialized(true);
  }, [isInitialized, fetchUserProfile]);

  const login = async (email, password) => {
    try {
      // Validate inputs
      if (!email || !password) {
        const message = 'Email and password are required';
        toast.error(message);
        return { success: false, error: message };
      }

      if (!email.includes('@')) {
        const message = 'Please enter a valid email address';
        toast.error(message);
        return { success: false, error: message };
      }

      const response = await axios.post('/api/auth/login', {
        email: email.trim().toLowerCase(),
        password
      });

      const { token, user } = response.data;
      
      if (!token || !user) {
        const message = 'Invalid response from server';
        toast.error(message);
        return { success: false, error: message };
      }
      
      // Store token - axios interceptor will attach it automatically
      localStorage.setItem('token', token);
      
      setUser(user);
      toast.success('Welcome back! Login successful.');
      
      return { success: true };
    } catch (error) {
      console.error('Login error:', error);
      
      let message = 'Login failed. Please try again.';
      
      if (error.response) {
        // Server responded with error status
        const status = error.response.status;
        const serverMessage = error.response.data?.error;
        
        if (status === 401) {
          message = serverMessage || 'Invalid email or password';
        } else if (status === 400) {
          message = serverMessage || 'Please check your email and password';
        } else if (status === 500) {
          message = 'Server error. Please try again later.';
        } else {
          message = serverMessage || message;
        }
      } else if (error.request) {
        // Network error
        message = 'Network error. Please check your internet connection.';
      }
      
      toast.error(message);
      return { success: false, error: message };
    }
  };

  const register = async (userData) => {
    try {
      // Validate inputs
      if (!userData.email || !userData.password) {
        const message = 'Email and password are required';
        toast.error(message);
        return { success: false, error: message };
      }

      if (!userData.email.includes('@')) {
        const message = 'Please enter a valid email address';
        toast.error(message);
        return { success: false, error: message };
      }

      if (userData.password.length < 6) {
        const message = 'Password must be at least 6 characters long';
        toast.error(message);
        return { success: false, error: message };
      }

      if (!userData.termsAccepted) {
        const message = 'You must accept the Terms & Conditions to continue';
        toast.error(message);
        return { success: false, error: message };
      }

      const response = await axios.post('/api/auth/register', {
        email: userData.email.trim().toLowerCase(),
        password: userData.password,
        termsAccepted: userData.termsAccepted
      });
      
      const { token, user } = response.data;
      
      if (!token || !user) {
        const message = 'Invalid response from server';
        toast.error(message);
        return { success: false, error: message };
      }
      
      // Store token - axios interceptor will attach it automatically
      localStorage.setItem('token', token);
      
      setUser(user);
      toast.success('Welcome to SmartKharch! Account created successfully.');
      
      return { success: true };
    } catch (error) {
      console.error('Registration error:', error);
      
      let message = 'Registration failed. Please try again.';
      
      if (error.response) {
        const status = error.response.status;
        const serverMessage = error.response.data?.error;
        
        if (status === 409) {
          message = 'An account with this email already exists.';
          toast.error(message, {
            toastId: 'registration-conflict', // Prevent duplicate toasts
            autoClose: 6000
          });
          return { 
            success: false, 
            error: message,
            shouldRedirectToLogin: true // Signal to redirect to login
          };
        } else if (status === 400) {
          message = serverMessage || 'Please check your information and try again';
        } else if (status === 429) {
          message = 'Too many registration attempts. Please wait a moment and try again.';
        } else if (status === 500) {
          message = 'Server error. Please try again later.';
        } else {
          message = serverMessage || message;
        }
      } else if (error.request) {
        message = 'Network error. Please check your internet connection.';
      }
      
      if (error.response?.status !== 409) {
        toast.error(message);
      }
      return { success: false, error: message };
    }
  };

  const value = {
    user,
    loading,
    login,
    register,
    logout,
    fetchUserProfile,
    setUser
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};