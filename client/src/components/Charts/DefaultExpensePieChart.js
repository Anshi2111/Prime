import React from 'react';
import ExpensePieChart from './ExpensePieChart';

const DefaultExpensePieChart = ({ 
  title = "Monthly Expense Overview",
  showIndividualCategories = false,
  className = ""
}) => {
  // This component automatically creates a pie chart with realistic default data
  // No setup required - just import and use!
  
  return (
    <ExpensePieChart
      title={title}
      showIndividualCategories={showIndividualCategories}
      className={className}
      onCategoryToggle={(category, isEnabled) => {
        console.log(`${category} toggled: ${isEnabled}`);
      }}
    />
  );
};

export default DefaultExpensePieChart;