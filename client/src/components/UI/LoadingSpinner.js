import React from 'react';
import './LoadingSpinner.css';

const LoadingSpinner = ({ size = 'medium', message = 'Loading...' }) => {
  const sizeClasses = {
    small: 'w-6',
    medium: 'w-10',
    large: 'w-16'
  };

  return (
    <div className="loading-spinner">
      <div className={`spinner ${sizeClasses[size] || sizeClasses.medium}`} />
      {message && (
        <p className="loading-message">
          {message}
        </p>
      )}
    </div>
  );
};

export default LoadingSpinner;