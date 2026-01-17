import React from 'react';
import { FiTrendingDown, FiTrendingUp } from 'react-icons/fi';
import './CategoryCard.css';

const CategoryCard = ({ category, onUpdate }) => {
  const { name, current_balance, allocation_percentage, color } = category;
  
  // Calculate progress percentage (assuming monthly income allocation)
  const progressPercentage = Math.min((current_balance / (allocation_percentage * 10)), 1) * 100; // Simplified calculation
  
  const isLowBalance = current_balance < (allocation_percentage * 5); // Threshold for low balance

  return (
    <div className="category-card">
      <div className="category-header">
        <div 
          className="category-color"
          style={{ backgroundColor: color }}
        />
        <div className="category-info">
          <h3 className="category-name">{name}</h3>
          <div className="category-allocation">
            {allocation_percentage}% allocation
          </div>
        </div>
        <div className={`category-status ${isLowBalance ? 'status-warning' : 'status-good'}`}>
          {isLowBalance ? <FiTrendingDown size={16} /> : <FiTrendingUp size={16} />}
        </div>
      </div>

      <div className="category-balance">
        <div className="balance-amount">
          ₹{current_balance.toFixed(2)}
        </div>
        <div className="balance-label">
          Available Balance
        </div>
      </div>

      <div className="category-progress">
        <div className="progress-bar">
          <div 
            className="progress-fill"
            style={{ 
              width: `${progressPercentage}%`,
              backgroundColor: color 
            }}
          />
        </div>
        <div className="progress-text">
          {progressPercentage.toFixed(0)}% remaining
        </div>
      </div>

      {isLowBalance && (
        <div className="category-warning">
          <span>Low balance - consider reducing spending</span>
        </div>
      )}
    </div>
  );
};

export default CategoryCard;