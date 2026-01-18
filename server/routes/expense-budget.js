/**
 * Expense-Based Budget Routes (Production-Ready)
 * 
 * CORRECT SEMANTICS:
 * - Monthly income is a single value (not categorized)
 * - Expenses are categorized as Fixed or Variable
 * - Fixed + Variable Expenses = Total Expenses = Monthly Income
 * - All calculations are mathematically accurate and deterministic
 */

const express = require('express');
const router = express.Router();
const ExpenseBasedBudgetEngine = require('../services/expenseBasedBudgetEngine');
const ExpenseBasedValidationService = require('../services/expenseBasedValidationService');
const FinancialUtils = require('../utils/financial');
const DateUtils = require('../utils/dateUtils');
const logger = require('../utils/logger');
const { authenticateToken } = require('../middleware/auth');

// Apply authentication to all routes
router.use(authenticateToken);

// Lazy-load services
const getBudgetEngine = () => {
  if (!router.budgetEngine) {
    router.budgetEngine = new ExpenseBasedBudgetEngine();
  }
  return router.budgetEngine;
};

const getValidationService = () => {
  if (!router.validationService) {
    router.validationService = new ExpenseBasedValidationService();
  }
  return router.validationService;
};

/**
 * GET /api/expense-budget/calculate
 * Calculate complete expense-based budget for specified month
 */
router.get('/calculate', async (req, res) => {
  try {
    const userId = req.user.userId; // Fixed: use userId instead of id
    const month = req.query.month || DateUtils.getCurrentMonth();

    // Validate month format
    if (!DateUtils.isValidMonthFormat(month)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid month format. Expected YYYY-MM',
        code: 'INVALID_MONTH_FORMAT'
      });
    }

    logger.info('Calculating expense-based budget', { userId, month });

    const budgetEngine = getBudgetEngine();
    const budgetCalculation = await budgetEngine.calculateExpenseBasedBudget(userId, month);

    if (!budgetCalculation.isValid) {
      return res.status(400).json({
        success: false,
        error: budgetCalculation.error,
        code: budgetCalculation.code,
        details: budgetCalculation
      });
    }

    res.json({
      success: true,
      data: budgetCalculation,
      metadata: {
        calculationType: 'expense-based',
        calculatedAt: budgetCalculation.calculatedAt,
        month: budgetCalculation.month
      }
    });
  } catch (error) {
    logger.error('Expense budget calculation failed', { userId: req.user?.userId }, error);
    res.status(500).json({
      success: false,
      error: 'Failed to calculate expense-based budget',
      message: error.message
    });
  }
});

/**
 * POST /api/expense-budget/validate-income
 * Validate monthly income setting
 */
router.post('/validate-income', async (req, res) => {
  try {
    const userId = req.user.userId; // Fixed: use userId instead of id
    const { monthlyIncome } = req.body;

    if (!monthlyIncome || parseFloat(monthlyIncome) <= 0) {
      return res.status(400).json({
        success: false,
        error: 'Monthly income must be provided and greater than zero',
        code: 'INVALID_INPUT'
      });
    }

    const validationService = getValidationService();
    const validation = await validationService.validateMonthlyIncome(userId, monthlyIncome);

    res.json({
      success: validation.isValid,
      validation,
      canProceed: validation.isValid
    });
  } catch (error) {
    logger.error('Monthly income validation failed', { userId: req.user?.userId }, error);
    res.status(500).json({
      success: false,
      error: 'Failed to validate monthly income',
      message: error.message
    });
  }
});

/**
 * POST /api/expense-budget/validate-fixed-expense
 * Validate fixed expense creation/update
 */
router.post('/validate-fixed-expense', async (req, res) => {
  try {
    const userId = req.user.userId; // Fixed: use userId instead of id
    const { amount, existingFixedExpenses = [] } = req.body;

    if (!amount || parseFloat(amount) <= 0) {
      return res.status(400).json({
        success: false,
        error: 'Fixed expense amount must be provided and greater than zero',
        code: 'INVALID_INPUT'
      });
    }

    const validationService = getValidationService();
    const validation = await validationService.validateFixedExpense(userId, amount, existingFixedExpenses);

    res.json({
      success: validation.isValid,
      validation,
      canProceed: validation.isValid
    });
  } catch (error) {
    logger.error('Fixed expense validation failed', { userId: req.user?.userId }, error);
    res.status(500).json({
      success: false,
      error: 'Failed to validate fixed expense',
      message: error.message
    });
  }
});

/**
 * POST /api/expense-budget/validate-variable-category
 * Validate variable expense category creation/update
 */
router.post('/validate-variable-category', async (req, res) => {
  try {
    const userId = req.user.userId; // Fixed: use userId instead of id
    const { categoryData, existingCategories = [] } = req.body;

    if (!categoryData || !categoryData.allocation_type) {
      return res.status(400).json({
        success: false,
        error: 'Category data with allocation type must be provided',
        code: 'INVALID_INPUT'
      });
    }

    const validationService = getValidationService();
    const validation = await validationService.validateVariableExpenseCategory(userId, categoryData, existingCategories);

    res.json({
      success: validation.isValid,
      validation,
      canProceed: validation.isValid
    });
  } catch (error) {
    logger.error('Variable expense category validation failed', { userId: req.user?.userId }, error);
    res.status(500).json({
      success: false,
      error: 'Failed to validate variable expense category',
      message: error.message
    });
  }
});

/**
 * POST /api/expense-budget/validate-transaction
 * Validate expense transaction before processing
 */
router.post('/validate-transaction', async (req, res) => {
  try {
    const userId = req.user.userId; // Fixed: use userId instead of id
    const transactionData = req.body;

    if (!transactionData.categoryId || !transactionData.amount) {
      return res.status(400).json({
        success: false,
        error: 'Category ID and amount are required',
        code: 'INVALID_INPUT'
      });
    }

    const validationService = getValidationService();
    const validation = await validationService.validateExpenseTransaction(userId, transactionData);

    res.json({
      success: validation.isValid,
      validation,
      canProceed: validation.canProceed || validation.isValid
    });
  } catch (error) {
    logger.error('Expense transaction validation failed', { userId: req.user?.userId }, error);
    res.status(500).json({
      success: false,
      error: 'Failed to validate expense transaction',
      message: error.message
    });
  }
});

/**
 * GET /api/expense-budget/validate-consistency
 * Validate complete expense budget consistency
 */
router.get('/validate-consistency', async (req, res) => {
  try {
    const userId = req.user.userId; // Fixed: use userId instead of id
    const month = req.query.month || DateUtils.getCurrentMonth();

    if (!DateUtils.isValidMonthFormat(month)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid month format. Expected YYYY-MM',
        code: 'INVALID_MONTH_FORMAT'
      });
    }

    const validationService = getValidationService();
    const validation = await validationService.validateExpenseBudgetConsistency(userId, month);

    res.json({
      success: validation.isConsistent,
      validation,
      metadata: {
        validationType: 'expense-budget-consistency',
        month,
        validatedAt: validation.validatedAt
      }
    });
  } catch (error) {
    logger.error('Expense budget consistency validation failed', { userId: req.user?.userId }, error);
    res.status(500).json({
      success: false,
      error: 'Failed to validate expense budget consistency',
      message: error.message
    });
  }
});

/**
 * GET /api/expense-budget/category-spending/:categoryId
 * Get actual spending for a specific expense category
 */
router.get('/category-spending/:categoryId', async (req, res) => {
  try {
    const userId = req.user.userId; // Fixed: use userId instead of id
    const categoryId = parseInt(req.params.categoryId);
    const month = req.query.month || DateUtils.getCurrentMonth();

    if (isNaN(categoryId) || categoryId <= 0) {
      return res.status(400).json({
        success: false,
        error: 'Valid category ID is required',
        code: 'INVALID_CATEGORY_ID'
      });
    }

    if (!DateUtils.isValidMonthFormat(month)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid month format. Expected YYYY-MM',
        code: 'INVALID_MONTH_FORMAT'
      });
    }

    const budgetEngine = getBudgetEngine();
    const spending = await budgetEngine.calculateCategorySpending(userId, categoryId, month);

    res.json({
      success: true,
      data: {
        categoryId,
        month,
        totalSpent: FinancialUtils.roundCurrency(spending),
        formattedAmount: FinancialUtils.formatCurrency(spending)
      }
    });
  } catch (error) {
    logger.error('Category spending calculation failed', { 
      userId: req.user?.userId, 
      categoryId: req.params.categoryId 
    }, error);
    res.status(500).json({
      success: false,
      error: 'Failed to calculate category spending',
      message: error.message
    });
  }
});

/**
 * GET /api/expense-budget/analytics
 * Get expense-based analytics with pie charts
 */
router.get('/analytics', async (req, res) => {
  try {
    const userId = req.user.userId; // Fixed: use userId instead of id
    const month = req.query.month || DateUtils.getCurrentMonth();
    const includeFixed = req.query.includeFixed !== 'false';

    if (!DateUtils.isValidMonthFormat(month)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid month format. Expected YYYY-MM',
        code: 'INVALID_MONTH_FORMAT'
      });
    }

    const budgetEngine = getBudgetEngine();
    const budgetCalculation = await budgetEngine.calculateExpenseBasedBudget(userId, month);

    if (!budgetCalculation.isValid) {
      return res.status(400).json({
        success: false,
        error: budgetCalculation.error,
        code: budgetCalculation.code
      });
    }

    const chartData = includeFixed 
      ? budgetCalculation.charts.withFixedExpenses 
      : budgetCalculation.charts.withoutFixedExpenses;

    res.json({
      success: true,
      data: {
        month,
        semantics: 'expense-based',
        includeFixedExpenses: includeFixed,
        pieChart: chartData,
        totals: {
          income: budgetCalculation.income.monthlyIncome,
          expenses: {
            fixed: budgetCalculation.expenses.fixed.total,
            variable: budgetCalculation.expenses.variable.actual,
            total: budgetCalculation.expenses.total
          },
          savings: budgetCalculation.savings.amount,
          savingsPercentage: budgetCalculation.savings.percentage
        },
        breakdown: {
          fixedExpenses: budgetCalculation.expenses.fixed.categories,
          variableExpenses: budgetCalculation.expenses.variable.categories,
          budgetUtilization: budgetCalculation.budget.utilizationPercentage
        },
        validation: budgetCalculation.validation
      }
    });
  } catch (error) {
    logger.error('Expense analytics calculation failed', { userId: req.user?.userId }, error);
    res.status(500).json({
      success: false,
      error: 'Failed to calculate expense analytics',
      message: error.message
    });
  }
});

/**
 * POST /api/expense-budget/recalculate
 * Recalculate and update all expense category balances
 */
router.post('/recalculate', async (req, res) => {
  try {
    const userId = req.user.userId; // Fixed: use userId instead of id
    const month = req.body.month || DateUtils.getCurrentMonth();

    if (!DateUtils.isValidMonthFormat(month)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid month format. Expected YYYY-MM',
        code: 'INVALID_MONTH_FORMAT'
      });
    }

    logger.info('Recalculating expense-based budget', { userId, month });

    const budgetEngine = getBudgetEngine();
    const budgetCalculation = await budgetEngine.calculateExpenseBasedBudget(userId, month);

    if (!budgetCalculation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'Cannot recalculate: ' + budgetCalculation.error,
        code: budgetCalculation.code,
        details: budgetCalculation
      });
    }

    // Update variable expense category balances in database
    const { getDatabase } = require('../database/init');
    const db = getDatabase();

    let updatedCategories = 0;
    for (const category of budgetCalculation.expenses.variable.categories) {
      const spent = await budgetEngine.calculateCategorySpending(userId, category.id, month);
      const newBalance = Math.max(0, FinancialUtils.subtractMoney(category.allocatedAmount, spent));

      await new Promise((resolve, reject) => {
        db.run(
          'UPDATE categories SET current_balance = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?',
          [newBalance, category.id, userId],
          (err) => {
            if (err) {
              logger.databaseError('Update category balance', [newBalance, category.id, userId], err);
              reject(err);
            } else {
              updatedCategories++;
              resolve();
            }
          }
        );
      });
    }

    logger.info('Expense budget recalculation completed', { 
      userId, 
      month, 
      updatedCategories 
    });

    res.json({
      success: true,
      message: 'Expense-based budget recalculated successfully',
      data: budgetCalculation,
      metadata: {
        updatedCategories,
        recalculatedAt: new Date().toISOString()
      }
    });
  } catch (error) {
    logger.error('Expense budget recalculation failed', { userId: req.user?.userId }, error);
    res.status(500).json({
      success: false,
      error: 'Failed to recalculate expense-based budget',
      message: error.message
    });
  }
});

/**
 * GET /api/expense-budget/health
 * Get expense budget health status
 */
router.get('/health', async (req, res) => {
  try {
    const userId = req.user.userId; // Fixed: use userId instead of id
    const currentMonth = DateUtils.getCurrentMonth();
    const previousMonth = DateUtils.getPreviousMonth(currentMonth);

    const budgetEngine = getBudgetEngine();
    const validationService = getValidationService();

    // Get current and previous month data
    const [currentBudget, previousBudget, validation] = await Promise.all([
      budgetEngine.calculateExpenseBasedBudget(userId, currentMonth),
      budgetEngine.calculateExpenseBasedBudget(userId, previousMonth),
      validationService.validateExpenseBudgetConsistency(userId, currentMonth)
    ]);

    // Calculate health metrics
    const healthMetrics = {
      budgetConsistency: validation.isConsistent,
      currentMonthValid: currentBudget.isValid,
      previousMonthValid: previousBudget.isValid,
      mathematicalAccuracy: validation.summary.mathematicallyCorrect,
      semanticCorrectness: validation.summary.semanticallyCorrect,
      savingsPositive: currentBudget.isValid && currentBudget.savings.amount > 0,
      fixedExpensesReasonable: currentBudget.isValid && currentBudget.expenses.fixed.percentage <= 70,
      variableWithinBudget: currentBudget.isValid && !currentBudget.expenses.variable.categories.some(
        cat => cat.allocatedAmount > cat.currentBalance + 100 // Small tolerance
      )
    };

    // Calculate overall health score
    const healthScore = Object.values(healthMetrics).filter(Boolean).length / Object.keys(healthMetrics).length * 100;

    res.json({
      success: true,
      healthScore: Math.round(healthScore),
      healthMetrics,
      budgetType: 'expense-based',
      currentMonth: {
        month: currentMonth,
        budget: currentBudget.isValid ? currentBudget : null,
        isValid: currentBudget.isValid
      },
      previousMonth: {
        month: previousMonth,
        budget: previousBudget.isValid ? previousBudget : null,
        isValid: previousBudget.isValid
      },
      validation,
      recommendations: this.generateHealthRecommendations(healthMetrics, currentBudget),
      checkedAt: new Date().toISOString()
    });
  } catch (error) {
    logger.error('Expense budget health check failed', { userId: req.user?.userId }, error);
    res.status(500).json({
      success: false,
      error: 'Failed to check expense budget health',
      message: error.message
    });
  }
});

/**
 * Generate health recommendations based on metrics
 * @param {Object} healthMetrics 
 * @param {Object} currentBudget 
 * @returns {Array}
 */
router.generateHealthRecommendations = function(healthMetrics, currentBudget) {
  const recommendations = [];

  if (!healthMetrics.savingsPositive) {
    recommendations.push({
      type: 'savings',
      priority: 'high',
      message: 'Consider reducing expenses to achieve positive savings',
      action: 'Review and optimize variable expense categories'
    });
  }

  if (!healthMetrics.fixedExpensesReasonable && currentBudget.isValid) {
    recommendations.push({
      type: 'fixed_expenses',
      priority: 'high',
      message: `Fixed expenses are ${currentBudget.expenses.fixed.percentage.toFixed(1)}% of income (recommended: <70%)`,
      action: 'Consider reducing fixed costs like subscriptions or rent'
    });
  }

  if (!healthMetrics.variableWithinBudget) {
    recommendations.push({
      type: 'variable_budget',
      priority: 'medium',
      message: 'Some variable expense categories are over budget',
      action: 'Review spending patterns and adjust category allocations'
    });
  }

  if (!healthMetrics.budgetConsistency) {
    recommendations.push({
      type: 'consistency',
      priority: 'high',
      message: 'Budget calculations have consistency issues',
      action: 'Run budget recalculation to fix mathematical errors'
    });
  }

  return recommendations;
};

module.exports = router;