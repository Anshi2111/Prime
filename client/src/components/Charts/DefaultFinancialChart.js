import React from 'react';
import FinancialBreakdownChart from './FinancialBreakdownChart';

const DefaultFinancialChart = ({ 
  monthlyIncome = 50000,
  className = ""
}) => {
  // This component automatically creates the exact chart shown in the screenshot
  // No setup required - matches the design perfectly!
  
  return (
    <FinancialBreakdownChart
      monthlyIncome={monthlyIncome}
      className={className}
    />
  );
};

export default DefaultFinancialChart;