import axios from 'axios';
import { toast } from 'react-toastify';

// Configure base URL
axios.defaults.baseURL = process.env.REACT_APP_API_URL || 'http://localhost:5000';

// Request interceptor to attach token
axios.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle token expiry
axios.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    const { response } = error;
    
    if (response?.status === 401) {
      // Token expired or invalid - clear auth state and redirect to login
      localStorage.removeItem('token');
      delete axios.defaults.headers.common['Authorization'];
      
      // Only show toast if not already on login/register page
      const currentPath = window.location.pathname;
      if (!currentPath.includes('/login') && !currentPath.includes('/register')) {
        toast.error('Your session has expired. Please log in again.');
        
        // Redirect to login after a short delay
        setTimeout(() => {
          window.location.href = '/login';
        }, 1500);
      }
    } else if (response?.status === 403) {
      // Forbidden - token is valid but insufficient permissions
      toast.error('Access denied. Please check your permissions.');
    } else if (response?.status === 429) {
      // Rate limited - don't clear token, just show message
      toast.error('Too many requests. Please wait a moment and try again.');
    } else if (response?.status >= 500) {
      // Server error
      toast.error('Server error. Please try again later.');
    }
    
    return Promise.reject(error);
  }
);

export default axios;