const express = require('express');
const BudgetCalculationEngine = require('../services/budgetCalculationEngine');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Lazy-load budget engine
const getBudgetEngine = () => {
  if (!router.budgetEngine) {
    router.budgetEngine = new BudgetCalculationEngine();
  }
  return router.budgetEngine;
};

// Get complete budget calculation for current month
router.get('/calculate', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const month = req.query.month || new Date().toISOString().slice(0, 7); // YYYY-MM format

    const budgetEngine = getBudgetEngine();
    const budgetCalculation = await budgetEngine.calculateCompleteBudget(userId, month);

    if (!budgetCalculation.isValid) {
      return res.status(400).json({
        error: budgetCalculation.error,
        details: budgetCalculation
      });
    }

    res.json({
      success: true,
      data: budgetCalculation
    });
  } catch (error) {
    console.error('Budget calculation error:', error);
    res.status(500).json({
      error: 'Failed to calculate budget',
      message: error.message
    });
  }
});

// Get month-to-month comparison
router.get('/compare', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const currentMonth = req.query.current || new Date().toISOString().slice(0, 7);
    const previousMonth = req.query.previous || (() => {
      const date = new Date();
      date.setMonth(date.getMonth() - 1);
      return date.toISOString().slice(0, 7);
    })();

    const budgetEngine = getBudgetEngine();
    const comparison = await budgetEngine.calculateMonthToMonthComparison(userId, currentMonth, previousMonth);

    res.json({
      success: true,
      data: {
        currentMonth,
        previousMonth,
        categories: comparison,
        summary: {
          totalCategories: comparison.length,
          increasedSpending: comparison.filter(c => c.trend === 'increased').length,
          decreasedSpending: comparison.filter(c => c.trend === 'decreased').length,
          newSpending: comparison.filter(c => c.isNewSpending).length,
          unchangedSpending: comparison.filter(c => c.trend === 'unchanged').length
        }
      }
    });
  } catch (error) {
    console.error('Budget comparison error:', error);
    res.status(500).json({
      error: 'Failed to calculate budget comparison',
      message: error.message
    });
  }
});

// Validate a transaction before processing
router.post('/validate-transaction', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { categoryId, amount, month } = req.body;

    if (!categoryId || !amount || amount <= 0) {
      return res.status(400).json({
        error: 'Category ID and valid amount are required'
      });
    }

    const budgetEngine = getBudgetEngine();
    const validation = await budgetEngine.validateTransaction(
      userId, 
      categoryId, 
      parseFloat(amount), 
      month || new Date().toISOString().slice(0, 7)
    );

    res.json({
      success: true,
      validation
    });
  } catch (error) {
    console.error('Transaction validation error:', error);
    res.status(500).json({
      error: 'Failed to validate transaction',
      message: error.message
    });
  }
});

// Get category spending for a specific month
router.get('/category-spending/:categoryId', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const categoryId = parseInt(req.params.categoryId);
    const month = req.query.month || new Date().toISOString().slice(0, 7);

    const budgetEngine = getBudgetEngine();
    const spent = await budgetEngine.calculateCategorySpent(userId, categoryId, month);

    res.json({
      success: true,
      data: {
        categoryId,
        month,
        totalSpent: spent
      }
    });
  } catch (error) {
    console.error('Category spending calculation error:', error);
    res.status(500).json({
      error: 'Failed to calculate category spending',
      message: error.message
    });
  }
});

// Recalculate and update all category balances
router.post('/recalculate', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const month = req.body.month || new Date().toISOString().slice(0, 7);

    // Get complete budget calculation
    const budgetEngine = getBudgetEngine();
    const budgetCalculation = await budgetEngine.calculateCompleteBudget(userId, month);

    if (!budgetCalculation.isValid) {
      return res.status(400).json({
        error: 'Cannot recalculate: ' + budgetCalculation.error,
        details: budgetCalculation
      });
    }

    // Update category balances in database
    const { getDatabase } = require('../database/init');
    const db = getDatabase();

    for (const category of budgetCalculation.expenses.categories) {
      const spent = await budgetEngine.calculateCategorySpent(userId, category.id, month);
      const newBalance = Math.max(0, category.allocatedAmount - spent);

      await new Promise((resolve, reject) => {
        db.run(
          'UPDATE categories SET current_balance = ? WHERE id = ? AND user_id = ?',
          [newBalance, category.id, userId],
          (err) => {
            if (err) reject(err);
            else resolve();
          }
        );
      });
    }

    res.json({
      success: true,
      message: 'Budget recalculated successfully',
      data: budgetCalculation
    });
  } catch (error) {
    console.error('Budget recalculation error:', error);
    res.status(500).json({
      error: 'Failed to recalculate budget',
      message: error.message
    });
  }
});

// Get analytics data with strict mathematical accuracy
router.get('/analytics', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const month = req.query.month || new Date().toISOString().slice(0, 7);
    const includeFixed = req.query.includeFixed !== 'false';

    const budgetEngine = getBudgetEngine();
    const budgetCalculation = await budgetEngine.calculateCompleteBudget(userId, month);

    if (!budgetCalculation.isValid) {
      return res.status(400).json({
        error: budgetCalculation.error,
        details: budgetCalculation
      });
    }

    const chartData = includeFixed 
      ? budgetCalculation.charts.withFixedExpenses 
      : budgetCalculation.charts.withoutFixedExpenses;

    res.json({
      success: true,
      data: {
        month,
        includeFixedExpenses: includeFixed,
        pieChart: chartData,
        totals: {
          income: budgetCalculation.income.monthlyIncome,
          expenses: budgetCalculation.expenses.totalExpenses,
          savings: budgetCalculation.savings.amount,
          savingsPercentage: budgetCalculation.savings.percentage
        },
        breakdown: {
          fixedExpenses: budgetCalculation.expenses.totalFixedExpenses,
          variableExpenses: budgetCalculation.expenses.totalVariableExpenses,
          categories: budgetCalculation.expenses.categories
        }
      }
    });
  } catch (error) {
    console.error('Analytics calculation error:', error);
    res.status(500).json({
      error: 'Failed to calculate analytics',
      message: error.message
    });
  }
});

module.exports = router;