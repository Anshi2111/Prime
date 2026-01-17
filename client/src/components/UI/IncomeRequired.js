import React from 'react';
import { Link } from 'react-router-dom';
import { FiDollarSign, FiArrowRight } from 'react-icons/fi';

const IncomeRequired = () => {
  return (
    <div className="income-required-container">
      <div className="income-required-card">
        <div className="income-required-icon">
          <FiDollarSign size={64} />
        </div>
        <h2 className="income-required-title">Set Your Monthly Income to Continue</h2>
        <p className="income-required-description">
          SmartKarch needs your monthly income to create budget categories and help you manage your spending effectively.
        </p>
        <p className="income-required-tagline">
          "Pehle frustrate ho lo, baad mein regret nahi"
        </p>
        <Link to="/settings" className="btn btn-primary btn-lg">
          Set Monthly Income
          <FiArrowRight size={20} />
        </Link>
      </div>
    </div>
  );
};

export default IncomeRequired;