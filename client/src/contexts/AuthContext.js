import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';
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

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      // Set default authorization header
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      
      // Verify token and get user profile
      fetchUserProfile();
    } else {
      setLoading(false);
    }
  }, []);

  const fetchUserProfile = async () => {
    try {
      const response = await axios.get('/api/auth/profile');
      setUser(response.data.user);
    } catch (error) {
      console.error('Failed to fetch user profile:', error);
      logout();
    } finally {
      setLoading(false);
    }
  };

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
      
      // Store token
      localStorage.setItem('token', token);
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      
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
      
      // Store token
      localStorage.setItem('token', token);
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      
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
          message = 'An account with this email already exists. Please sign in instead.';
        } else if (status === 400) {
          message = serverMessage || 'Please check your information and try again';
        } else if (status === 500) {
          message = 'Server error. Please try again later.';
        } else {
          message = serverMessage || message;
        }
      } else if (error.request) {
        message = 'Network error. Please check your internet connection.';
      }
      
      toast.error(message);
      return { success: false, error: message };
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    delete axios.defaults.headers.common['Authorization'];
    setUser(null);
    toast.info('Logged out successfully');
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