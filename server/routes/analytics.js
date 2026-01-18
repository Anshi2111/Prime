const express = require('express');
const { authenticateToken } = require('../middleware/auth');
const FinanceStateService = require('../services/financeStateService');

const router = express.Router();

// Get comprehensive analytics data using single source of truth
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { period = 'monthly' } = req.query;
    const userId = req.user.userId;

    // Get analytics data from single source of truth
    const analyticsData = await FinanceStateService.getAnalyticsData(userId, period);
    
    res.json({
      success: true,
      analytics: analyticsData,
      period,
      monthlySalary: analyticsData.monthlyIncome
    });
  } catch (error) {
    console.error('Failed to fetch analytics:', error);
    res.status(500).json({ 
      error: 'Failed to fetch analytics data',
      message: error.message 
    });
  }
});

// Get spending trends for charts using single source of truth
router.get('/trends', authenticateToken, async (req, res) => {
  try {
    const { period = 'monthly' } = req.query;
    const userId = req.user.userId;

    // Get complete finance state
    const financeState = await FinanceStateService.getFinanceState(userId);
    
    // Generate trend data from transactions
    const trendData = generateTrendData(financeState.transactions, period);
    
    res.json({
      success: true,
      trends: trendData,
      period
    });
  } catch (error) {
    console.error('Failed to fetch trends:', error);
    res.status(500).json({ 
      error: 'Failed to fetch trend data',
      message: error.message 
    });
  }
});

// Get category-wise detailed analytics using single source of truth
router.get('/categories', authenticateToken, async (req, res) => {
  try {
    const { period = 'monthly' } = req.query;
    const userId = req.user.userId;

    // Get analytics data from single source of truth
    const analyticsData = await FinanceStateService.getAnalyticsData(userId, period);
    
    res.json({
      success: true,
      categories: analyticsData.categoryAnalytics,
      monthlySalary: analyticsData.monthlyIncome
    });
  } catch (error) {
    console.error('Failed to fetch category analytics:', error);
    res.status(500).json({ 
      error: 'Failed to fetch category analytics',
      message: error.message 
    });
  }
});

// Helper function to generate trend data
function generateTrendData(transactions, period) {
  const now = new Date();
  const data = [];
  
  if (period === 'weekly') {
    // Last 8 weeks
    for (let i = 7; i >= 0; i--) {
      const weekStart = new Date(now);
      weekStart.setDate(weekStart.getDate() - (i * 7) - weekStart.getDay());
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 6);
      
      const weekTxns = transactions.filter(txn => {
        const txnDate = new Date(txn.created_at);
        return txnDate >= weekStart && txnDate <= weekEnd && txn.status === 'user-confirmed';
      });
      
      data.push({
        date: weekStart.toISOString().split('T')[0],
        daily_spending: weekTxns.reduce((sum, txn) => sum + txn.amount, 0),
        transaction_count: weekTxns.length,
        period: `Week ${i + 1}`
      });
    }
  } else if (period === 'yearly') {
    // Last 12 months
    for (let i = 11; i >= 0; i--) {
      const monthStart = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 0);
      
      const monthTxns = transactions.filter(txn => {
        const txnDate = new Date(txn.created_at);
        return txnDate >= monthStart && txnDate <= monthEnd && txn.status === 'user-confirmed';
      });
      
      data.push({
        date: monthStart.toISOString().split('T')[0],
        daily_spending: monthTxns.reduce((sum, txn) => sum + txn.amount, 0),
        transaction_count: monthTxns.length,
        period: monthStart.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
      });
    }
  } else {
    // Last 6 months (default)
    for (let i = 5; i >= 0; i--) {
      const monthStart = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 0);
      
      const monthTxns = transactions.filter(txn => {
        const txnDate = new Date(txn.created_at);
        return txnDate >= monthStart && txnDate <= monthEnd && txn.status === 'user-confirmed';
      });
      
      data.push({
        date: monthStart.toISOString().split('T')[0],
        daily_spending: monthTxns.reduce((sum, txn) => sum + txn.amount, 0),
        transaction_count: monthTxns.length,
        period: monthStart.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
      });
    }
  }
  
  return data;
}

// Get analytics data with expense breakdown (Fixed vs Variable) using single source of truth
router.get('/income-breakdown', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { includeFixed = 'true' } = req.query;
    const includeFixedExpenses = includeFixed === 'true';
    
    // Get complete finance state from single source of truth
    const financeState = await FinanceStateService.getFinanceState(userId);
    
    const {
      monthlyIncome,
      categories,
      fixedExpenses,
      totalAllocated,
      totalSpent,
      unallocatedBalance
    } = financeState;

    // Calculate totals according to finance rules
    const totalFixedExpenses = fixedExpenses.reduce((sum, exp) => sum + exp.allocatedAmount, 0);
    const totalVariableSpent = categories.reduce((sum, cat) => sum + cat.spentAmount, 0);
    const totalVariableBudget = categories.reduce((sum, cat) => sum + cat.allocatedAmount, 0);
    
    // RULE: savings = monthlyIncome - totalSpent (only variable spending, NOT fixed expenses)
    // Fixed expenses are allocated but not auto-spent, so they remain available
    const savings = monthlyIncome - totalVariableSpent;
    
    // For analytics, totalExpenses should only include actual spending (variable only)
    const totalExpenses = totalVariableSpent;

    // Check if user has any budget allocation
    const hasFixedExpenses = fixedExpenses.length > 0;
    const hasVariableCategories = categories.length > 0;
    const hasBudgetData = hasFixedExpenses || hasVariableCategories;

    let pieChartData = [];

    if (!hasBudgetData && monthlyIncome > 0) {
      // Auto-create basic budget structure using 50-35-15 rule
      const suggestedFixedExpenses = monthlyIncome * 0.50; // 50% for fixed expenses
      const suggestedVariableBudget = monthlyIncome * 0.35; // 35% for variable expenses
      const suggestedSavings = monthlyIncome * 0.15; // 15% for savings
      
      pieChartData = [
        {
          name: 'Suggested Fixed Expenses',
          value: suggestedFixedExpenses,
          color: '#EF4444',
          percentage: '50.0',
          isSuggestion: true
        },
        {
          name: 'Suggested Variable Budget',
          value: suggestedVariableBudget,
          color: '#F59E0B',
          percentage: '35.0',
          isSuggestion: true
        },
        {
          name: 'Suggested Savings',
          value: suggestedSavings,
          color: '#10B981',
          percentage: '15.0',
          isSuggestion: true
        }
      ];
    } else if (hasBudgetData) {
      if (includeFixedExpenses) {
        // Show complete breakdown: Fixed Expenses, Variable Spending, Variable Budget Remaining, Unallocated
        const variableBudgetRemaining = Math.max(0, totalVariableBudget - totalVariableSpent);
        
        pieChartData = [
          {
            name: 'Fixed Expenses',
            value: totalFixedExpenses,
            color: '#EF4444',
            percentage: monthlyIncome > 0 ? ((totalFixedExpenses / monthlyIncome) * 100).toFixed(1) : '0'
          },
          {
            name: 'Variable Spending',
            value: totalVariableSpent,
            color: '#F59E0B',
            percentage: monthlyIncome > 0 ? ((totalVariableSpent / monthlyIncome) * 100).toFixed(1) : '0'
          },
          {
            name: 'Variable Budget Remaining',
            value: variableBudgetRemaining,
            color: '#3B82F6',
            percentage: monthlyIncome > 0 ? ((variableBudgetRemaining / monthlyIncome) * 100).toFixed(1) : '0'
          },
          {
            name: 'Unallocated Income',
            value: unallocatedBalance,
            color: '#8B5CF6',
            percentage: monthlyIncome > 0 ? ((unallocatedBalance / monthlyIncome) * 100).toFixed(1) : '0'
          }
        ].filter(item => item.value > 0);
      } else {
        // Show only variable expenses breakdown (excluding fixed expenses)
        const remainingAfterFixed = monthlyIncome - totalFixedExpenses;
        const variableBudgetRemaining = Math.max(0, totalVariableBudget - totalVariableSpent);
        const unallocatedVariableBudget = Math.max(0, remainingAfterFixed - totalVariableBudget);
        
        pieChartData = [
          {
            name: 'Variable Spending',
            value: totalVariableSpent,
            color: '#F59E0B',
            percentage: remainingAfterFixed > 0 ? ((totalVariableSpent / remainingAfterFixed) * 100).toFixed(1) : '0'
          },
          {
            name: 'Variable Budget Remaining',
            value: variableBudgetRemaining,
            color: '#3B82F6',
            percentage: remainingAfterFixed > 0 ? ((variableBudgetRemaining / remainingAfterFixed) * 100).toFixed(1) : '0'
          },
          {
            name: 'Unallocated Variable Budget',
            value: unallocatedVariableBudget,
            color: '#8B5CF6',
            percentage: remainingAfterFixed > 0 ? ((unallocatedVariableBudget / remainingAfterFixed) * 100).toFixed(1) : '0'
          }
        ].filter(item => item.value > 0);
      }
    }

    // Enhanced response with auto-detection capabilities
    res.json({
      pieChartData,
      summary: {
        totalIncome: monthlyIncome,
        monthlySalary: monthlyIncome,
        fixedExpenses: totalFixedExpenses,
        variableExpenses: totalVariableSpent,
        variableBudget: totalVariableBudget,
        totalExpenses,
        totalBudgetAllocated: totalAllocated,
        savings,
        includeFixedExpenses,
        hasBudgetData,
        hasFixedExpenses,
        hasVariableCategories,
        categoriesCount: categories.length,
        fixedExpensesCount: fixedExpenses.length,
        autoDetected: !hasBudgetData && monthlyIncome > 0,
        message: !hasBudgetData && monthlyIncome > 0 
          ? 'Showing suggested budget allocation based on your monthly income. Set up your actual budget for personalized insights.'
          : !hasBudgetData 
          ? 'No budget allocation found. Please set up your fixed expenses and variable categories.'
          : null
      },
      // Provide existing data for auto-integration
      existingData: {
        fixedExpenses: fixedExpenses.map(exp => ({
          id: exp.id,
          categoryName: exp.name,
          amount: exp.allocatedAmount,
          description: exp.description
        })),
        variableCategories: categories.map(cat => ({
          id: cat.id,
          name: cat.name,
          allocationType: cat.allocation_type,
          allocationPercentage: cat.allocation_percentage,
          fixedAmount: cat.fixed_amount,
          allocatedAmount: cat.allocatedAmount,
          spentAmount: cat.spentAmount,
          remainingAmount: cat.remainingAmount,
          color: cat.color
        }))
      }
    });
  } catch (error) {
    console.error('Failed to fetch income breakdown:', error);
    res.status(500).json({ 
      error: 'Failed to fetch income breakdown',
      message: error.message 
    });
  }
});

module.exports = router;