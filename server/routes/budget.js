const express = require('express');
const { body, validationResult } = require('express-validator');
const { getDatabase } = require('../database/init');
const { authenticateToken } = require('../middleware/auth');
const ExpenseBasedBudgetEngine = require('../services/expenseBasedBudgetEngine');
const ExpenseBasedValidationService = require('../services/expenseBasedValidationService');
const FinancialUtils = require('../utils/financial');
const DateUtils = require('../utils/dateUtils');
const logger = require('../utils/logger');

const router = express.Router();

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

// Get budget summary using expense-based calculation engine
router.get('/summary', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const month = req.query.month || DateUtils.getCurrentMonth();

    logger.info('Calculating budget summary', { userId, month });

    // Use the expense-based calculation engine for accurate budget data
    const budgetEngine = getBudgetEngine();
    const budgetCalculation = await budgetEngine.calculateExpenseBasedBudget(userId, month);

    if (!budgetCalculation.isValid) {
      logger.warn('Budget calculation invalid', { userId, error: budgetCalculation.error });
      return res.status(400).json({
        error: budgetCalculation.error,
        code: budgetCalculation.code,
        details: budgetCalculation
      });
    }

    // Format response to match existing API structure
    const response = {
      monthlySalary: budgetCalculation.income.monthlyIncome,
      totalCategories: budgetCalculation.expenses.variable.categories.length,
      totalAllocated: budgetCalculation.expenses.total,
      totalPercentage: budgetCalculation.budget.utilizationPercentage,
      availableBalance: budgetCalculation.savings.amount,
      currentBalance: budgetCalculation.savings.amount,
      fixedExpenses: budgetCalculation.expenses.fixed.total,
      variableExpenses: budgetCalculation.expenses.variable.actual,
      savingsPercentage: budgetCalculation.savings.percentage,
      isOverBudget: budgetCalculation.savings.isNegative,
      calculatedAt: budgetCalculation.calculatedAt,
      semantics: 'expense-based'
    };

    logger.info('Budget summary calculated successfully', { userId, response });
    res.json(response);
  } catch (error) {
    logger.error('Budget summary calculation failed', { userId: req.user?.userId }, error);
    res.status(500).json({ 
      error: 'Failed to calculate budget summary',
      message: error.message 
    });
  }
});

// Create default budget plan with expense-based validation
router.post('/create-default', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const db = getDatabase();

    logger.info('Creating default budget plan', { userId });

    // Check if user has salary set
    const user = await new Promise((resolve, reject) => {
      db.get('SELECT monthly_salary FROM users WHERE id = ?', [userId], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (!user.monthly_salary || user.monthly_salary <= 0) {
      return res.status(400).json({ 
        error: 'Monthly salary must be set and greater than 0 before creating budget plan. Please update your profile first.' 
      });
    }

    // Check if user already has categories
    const existingCategories = await new Promise((resolve, reject) => {
      db.get('SELECT COUNT(*) as count FROM categories WHERE user_id = ?', [userId], (err, result) => {
        if (err) reject(err);
        else resolve(result);
      });
    });

    if (existingCategories.count > 0) {
      return res.status(400).json({ 
        error: 'You already have budget categories. Delete existing categories first or use the recalculate option.' 
      });
    }

    // Create default fixed expenses first
    const defaultFixedExpenses = [
      { categoryName: 'Rent/EMI', amount: Math.round(user.monthly_salary * 0.30), description: 'Monthly rent or home loan EMI' },
      { categoryName: 'Utilities', amount: Math.round(user.monthly_salary * 0.05), description: 'Electricity, water, gas bills' },
      { categoryName: 'Insurance', amount: Math.round(user.monthly_salary * 0.03), description: 'Health and life insurance premiums' }
    ];

    const totalFixedExpenses = defaultFixedExpenses.reduce((sum, exp) => sum + exp.amount, 0);
    const remainingBudget = user.monthly_salary - totalFixedExpenses;

    // Validate fixed expenses don't exceed income
    const validationService = getValidationService();
    const fixedValidation = await validationService.validateFixedExpense(userId, 0, defaultFixedExpenses);
    
    if (!fixedValidation.isValid) {
      return res.status(400).json({
        error: fixedValidation.error,
        code: fixedValidation.code
      });
    }

    // Create default variable expense categories
    const defaultVariableCategories = [
      { name: 'Food & Dining', percentage: 25, color: '#F59E0B' },
      { name: 'Transportation', percentage: 15, color: '#8B5CF6' },
      { name: 'Shopping', percentage: 20, color: '#EF4444' },
      { name: 'Entertainment', percentage: 10, color: '#10B981' },
      { name: 'Health & Fitness', percentage: 10, color: '#06B6D4' },
      { name: 'Savings', percentage: 20, color: '#3B82F6' }
    ];

    // Validate total percentage is 100%
    const totalPercentage = defaultVariableCategories.reduce((sum, cat) => sum + cat.percentage, 0);
    if (totalPercentage !== 100) {
      return res.status(500).json({ error: 'Internal error: Default categories do not sum to 100%' });
    }

    // Create fixed expenses
    const createdFixedExpenses = [];
    for (const expense of defaultFixedExpenses) {
      const result = await new Promise((resolve, reject) => {
        db.run(
          'INSERT INTO fixed_expenses (user_id, category_name, amount, description, is_active, created_at) VALUES (?, ?, ?, ?, ?, datetime("now"))',
          [userId, expense.categoryName, expense.amount, expense.description, true],
          function(err) {
            if (err) reject(err);
            else resolve({ id: this.lastID, ...expense });
          }
        );
      });
      createdFixedExpenses.push(result);
    }

    // Create variable expense categories
    const createdVariableCategories = [];
    for (const category of defaultVariableCategories) {
      const balance = FinancialUtils.roundCurrency((remainingBudget * category.percentage) / 100);
      
      const result = await new Promise((resolve, reject) => {
        db.run(
          'INSERT INTO categories (user_id, name, allocation_type, allocation_percentage, current_balance, color, is_default, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, datetime("now"))',
          [userId, category.name, 'percentage', category.percentage, balance, category.color, true],
          function(err) {
            if (err) reject(err);
            else resolve({
              id: this.lastID,
              name: category.name,
              allocation_type: 'percentage',
              allocation_percentage: category.percentage,
              current_balance: balance,
              color: category.color,
              is_default: true
            });
          }
        );
      });
      createdVariableCategories.push(result);
    }

    logger.info('Default budget plan created successfully', { 
      userId, 
      fixedExpensesCount: createdFixedExpenses.length,
      variableCategoriesCount: createdVariableCategories.length 
    });

    res.status(201).json({
      message: 'Default expense-based budget plan created successfully',
      fixedExpenses: createdFixedExpenses,
      variableCategories: createdVariableCategories,
      summary: {
        monthlyIncome: user.monthly_salary,
        totalFixedExpenses,
        remainingBudget,
        totalVariableAllocated: remainingBudget,
        semantics: 'expense-based'
      }
    });
  } catch (error) {
    logger.error('Failed to create default budget plan', { userId: req.user?.userId }, error);
    res.status(500).json({
      error: 'Failed to create default budget plan',
      message: error.message
    });
  }
});

// Recalculate all category balances using expense-based engine
router.post('/recalculate', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const month = req.body.month || DateUtils.getCurrentMonth();

    logger.info('Recalculating budget', { userId, month });

    // Use expense-based budget engine for recalculation
    const budgetEngine = getBudgetEngine();
    const budgetCalculation = await budgetEngine.calculateExpenseBasedBudget(userId, month);

    if (!budgetCalculation.isValid) {
      return res.status(400).json({
        error: 'Cannot recalculate: ' + budgetCalculation.error,
        code: budgetCalculation.code,
        details: budgetCalculation
      });
    }

    const db = getDatabase();
    const updatedCategories = [];

    // Update variable expense category balances
    for (const category of budgetCalculation.expenses.variable.categories) {
      const spent = await budgetEngine.calculateCategorySpending(userId, category.id, month);
      const newBalance = Math.max(0, FinancialUtils.subtractMoney(category.allocatedAmount, spent));

      await new Promise((resolve, reject) => {
        db.run(
          'UPDATE categories SET current_balance = ?, updated_at = datetime("now") WHERE id = ? AND user_id = ?',
          [newBalance, category.id, userId],
          (err) => {
            if (err) {
              logger.databaseError('Update category balance during recalculation', [newBalance, category.id, userId], err);
              reject(err);
            } else {
              resolve();
            }
          }
        );
      });

      updatedCategories.push({
        ...category,
        current_balance: newBalance,
        spent_amount: spent
      });
    }

    logger.info('Budget recalculation completed', { 
      userId, 
      month, 
      updatedCategories: updatedCategories.length 
    });

    res.json({
      message: 'Expense-based budget recalculated successfully',
      categories: updatedCategories,
      summary: {
        monthlyIncome: budgetCalculation.income.monthlyIncome,
        totalFixedExpenses: budgetCalculation.expenses.fixed.total,
        totalVariableExpenses: budgetCalculation.expenses.variable.actual,
        totalExpenses: budgetCalculation.expenses.total,
        savings: budgetCalculation.savings.amount,
        semantics: 'expense-based'
      },
      recalculatedAt: new Date().toISOString()
    });
  } catch (error) {
    logger.error('Budget recalculation failed', { userId: req.user?.userId }, error);
    res.status(500).json({
      error: 'Failed to recalculate budget',
      message: error.message
    });
  }
});

// Validate budget allocation
router.post('/validate', authenticateToken, [
  body('categories').isArray().withMessage('Categories must be an array'),
  body('categories.*.name').notEmpty().withMessage('Category name is required'),
  body('categories.*.allocation_type').isIn(['percentage', 'fixed']).withMessage('Invalid allocation type'),
  body('categories.*.allocation_percentage').optional().isFloat({ min: 0, max: 100 }).withMessage('Percentage must be between 0 and 100'),
  body('categories.*.fixed_amount').optional().isFloat({ min: 0 }).withMessage('Fixed amount must be positive')
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed',
      details: errors.array().map(err => err.msg)
    });
  }

  const { categories } = req.body;
  const db = getDatabase();

  // Get user salary
  db.get('SELECT monthly_salary FROM users WHERE id = ?', [req.user.userId], (err, user) => {
    if (err) {
      return res.status(500).json({ error: 'Database error occurred' });
    }

    if (!user || !user.monthly_salary) {
      return res.status(400).json({ error: 'Monthly salary must be set before validating budget' });
    }

    // Calculate totals
    let totalPercentage = 0;
    let totalFixed = 0;
    const validationErrors = [];

    categories.forEach((category, index) => {
      if (category.allocation_type === 'percentage') {
        if (!category.allocation_percentage && category.allocation_percentage !== 0) {
          validationErrors.push(`Category ${index + 1}: Percentage allocation is required`);
        } else {
          totalPercentage += category.allocation_percentage;
        }
      } else if (category.allocation_type === 'fixed') {
        if (!category.fixed_amount && category.fixed_amount !== 0) {
          validationErrors.push(`Category ${index + 1}: Fixed amount is required`);
        } else {
          totalFixed += category.fixed_amount;
        }
      }
    });

    if (validationErrors.length > 0) {
      return res.status(400).json({ 
        error: 'Category validation failed',
        details: validationErrors
      });
    }

    // Check if total allocation exceeds salary
    if (totalPercentage > 100) {
      return res.status(400).json({ 
        error: `Total percentage allocation (${totalPercentage}%) exceeds 100%`,
        totalPercentage,
        excess: totalPercentage - 100
      });
    }

    const percentageAmount = (user.monthly_salary * totalPercentage) / 100;
    const totalAllocated = percentageAmount + totalFixed;

    if (totalAllocated > user.monthly_salary) {
      return res.status(400).json({ 
        error: `Total budget allocation (₹${totalAllocated.toLocaleString('en-IN')}) exceeds monthly salary (₹${user.monthly_salary.toLocaleString('en-IN')})`,
        totalAllocated,
        monthlySalary: user.monthly_salary,
        excess: totalAllocated - user.monthly_salary,
        breakdown: {
          percentageAmount,
          fixedAmount: totalFixed,
          totalPercentage
        }
      });
    }

    // Validation passed
    res.json({
      valid: true,
      message: 'Budget allocation is valid',
      summary: {
        totalPercentage,
        totalFixed,
        percentageAmount,
        totalAllocated,
        availableBalance: user.monthly_salary - totalAllocated,
        monthlySalary: user.monthly_salary
      }
    });
  });
});

module.exports = router;